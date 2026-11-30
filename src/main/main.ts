// Entry point of the Electron main process: wires settings, the overlay windows (one per Claude
// Code account the user opened, overlay.ts), the tray icon, the menu and IPC together.
//
// Dev flags:
//   --mock[=scenario]      fake data (scenarios in mock.ts), separate userData directory
//   --screenshot=<file>    render, save a PNG of the overlay to <file> (more windows: <file>-2.png …), then quit
//   --compact / --expanded override the view mode for this run
//   --theme=<system|dark|light>, --scale=<0.9|1|1.15|1.3|1.5> override theme and size (screenshots)
//   --keep-occlusion       Windows: leave Chromium's window occlusion tracker on (to test the
//                          blank-overlay watchdog, D60)
// User options:
//   --claude-config-dir=<folder|default>  show that Claude Code account (config folder): its own
//                          window if it has one, else the main window switches to it; a running copy
//                          does the same (claude-accounts.ts)
//   --codex-home=<folder|default>  the same for a ChatGPT account (a Codex folder, CODEX_HOME; Phase 12)
import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  nativeImage,
  nativeTheme,
  net,
  powerMonitor,
  screen,
  shell,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  type Menu,
} from 'electron';
import type { ChildProcess } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { claudeCodeAction, codexAction } from '../shared/format';
import type { AccountInfo } from '../shared/types';
import {
  CODEX_AUTH_FILE,
  CODEX_DEFAULT_KEY,
  CODEX_SETUP_URL,
  CODEX_USAGE_URL,
  chatGptAtStart,
  chooseCodexFolder,
  codexDirOf,
  codexHomeArg,
  codexHomeOf,
  codexKey,
  codexLogName,
  codexMenuEntries,
  codexShortLabel,
  codexStateKey,
  defaultCodexHome,
  findCodexBinary,
  isCodexKey,
  nextCodexFolder,
} from './codex-accounts';
import { codexEnv, readCodexUsage, startCodexLogin, type CodexLogin } from './codex-app-server';
import { CodexLogsSource, CodexSource, readCodexLogLimits } from './codex-source';
import {
  accountLogName,
  accountMenuEntries,
  accountShortLabel,
  accountStateKey,
  chooseFolder,
  claudeCodeLocation,
  configDirArg,
  nextAccountFolder,
  normalizeFolder,
  type ClaudeCodeLocation,
} from './claude-accounts';
import {
  CLAUDE_CODE_SETUP_URL,
  INSTALL_COMMANDS,
  findClaudeBinary,
  findLinuxTerminal,
  planTerminalJob,
  runLaunchPlan,
  type TerminalFacts,
} from './claude-code-launcher';
import {
  MIN_RENEWAL_VERSION,
  RENEWAL_ARGS,
  RENEW_TIMEOUT_MS,
  parseClaudeVersion,
  readClaudeVersion,
  renewalEnv,
  renewalResult,
  runHidden,
  usagePathClash,
  versionAtLeast,
  type RenewalResult,
} from './claude-code-renewal';
import { accountInfo, parseClaudeCodeAccount, readClaudeCodeAccount, readCredentials, type ClaudeCodeAccount } from './credentials';
import { DesktopSource, desktopDataDirs, readDesktopHistory, watchDesktopHistory } from './desktop-source';
import { AttemptBudget, describeProcessGone, isCleanExit, relaunchOptions } from './recovery-core';
import { RotatingLog, describeError } from './log';
import { createLoginItem } from './login-item';
import { reconcileLoginItem } from './login-item-core';
import { buildMenu, type MenuActions } from './menu';
import { MOCK_SCENARIOS, createMockSource, isMockScenario, type MockScenario, type MockSetup } from './mock';
import { Notifier } from './notifications';
import { Overlay, type OverlayHost, type OverlaySetup } from './overlay';
import { DEFAULT_WINDOW, SCALE_OPTIONS, SettingsStore, THEMES, type ThemeSetting } from './settings';
import { registerShortcuts, unregisterShortcuts } from './shortcuts';
import { shortcutLabel, type ShortcutsStatus } from './shortcuts-core';
import { loadSnapshot } from './snapshot-cache';
import { TrayController } from './tray';
import { updateMode, type UpdateMenuItem } from './update-core';
import { Updater } from './updater';
import { fetchUsageJson } from './usage-api';
import { ClaudeCodeSource } from './usage-source';
import { VirtualDesktops } from './virtual-desktops';
import { DesktopPicker } from './desktop-picker';
import { desktopMenuEntries, desktopMenuTitle, desktopPickerState, pickDesktop, type DesktopSet } from './virtual-desktops-core';
import { APP_ICON_PATH } from './window';

interface CliOptions {
  mock: MockScenario | null;
  screenshot: string | null;
  compact: boolean | null;
  theme: ThemeSetting | null;
  scale: number | null;
  keepOcclusion: boolean;
}

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = { mock: null, screenshot: null, compact: null, theme: null, scale: null, keepOcclusion: false };
  for (const arg of argv) {
    if (arg === '--mock') options.mock = 'normal';
    else if (arg === '--keep-occlusion') options.keepOcclusion = true;
    else if (arg.startsWith('--mock=')) {
      const scenario = arg.slice('--mock='.length);
      if (isMockScenario(scenario)) options.mock = scenario;
      else console.warn(`Unknown mock scenario "${scenario}". Options: ${MOCK_SCENARIOS.join(', ')}`);
    } else if (arg.startsWith('--screenshot=')) options.screenshot = resolve(arg.slice('--screenshot='.length));
    else if (arg === '--compact') options.compact = true;
    else if (arg === '--expanded') options.compact = false;
    else if (arg.startsWith('--theme=')) {
      const theme = arg.slice('--theme='.length) as ThemeSetting;
      if (THEMES.includes(theme)) options.theme = theme;
    } else if (arg.startsWith('--scale=')) {
      const scale = SCALE_OPTIONS.find((option) => option === Number(arg.slice('--scale='.length)));
      if (scale !== undefined) options.scale = scale;
    }
  }
  return options;
}

const cli = parseArgs(process.argv.slice(1));

/** Windows AppUserModelId; must equal build.appId in package.json (installer shortcuts use it). */
const APP_ID = 'com.masoudjaafari.claude-usage';

// Mock runs get their own settings/cache so they never touch real data (and can run side by side).
if (cli.mock) app.setPath('userData', join(app.getPath('userData'), 'mock-data'));

// Windows: Chromium's native window occlusion tracker decides when a window is fully covered — by
// another window, a full-screen capture overlay, the lock screen, a switched-off display — and then
// hides the page and stops drawing it. When the "uncovered" step goes missing (seen twice after the
// Snipping Tool's Win+Shift+S overlay), the overlay stays invisible although the window is shown,
// and nothing but a restart brings it back. An always-on-top overlay gains nothing from the
// tracker, so it is switched off (D60). Must be set before the app is ready.
if (process.platform === 'win32' && !cli.keepOcclusion) app.commandLine.appendSwitch('disable-features', 'CalculateNativeWinOcclusion');

if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.whenReady().then(start, (err: unknown) => {
    console.error(err);
    app.exit(1);
  });
}

/** Menu items that act on the window whose menu it is (menuFor below). */
type WindowAction =
  | 'closeWindow'
  | 'refresh'
  | 'setCompact'
  | 'setClaudeCodeDir'
  | 'addClaudeCodeDir'
  | 'setCodexAccount'
  | 'addCodexHome'
  | 'moveToDisplay'
  | 'resetPosition'
  | 'setDesktops'
  | 'openDesktopPicker';

/** How long a sign-in for a new account may take before its empty folder is removed again. */
const NEW_ACCOUNT_WAIT_MS = 15 * 60_000;

function start(): void {
  if (process.platform === 'darwin') app.dock?.hide();
  if (process.platform === 'win32') app.setAppUserModelId(APP_ID);

  const userData = app.getPath('userData');
  // Electron's logs folder: userData/logs on Windows and Linux, ~/Library/Logs/Claude Usage on macOS.
  // Mock runs keep theirs next to their own userData.
  app.setAppLogsPath(cli.mock ? join(userData, 'logs') : undefined);
  const log = new RotatingLog(app.getPath('logs'));
  const settings = new SettingsStore(join(userData, 'settings.json'), !cli.screenshot);
  if (cli.theme) settings.update({ theme: cli.theme });
  if (cli.scale) settings.update({ scale: cli.scale });
  // Sets prefers-color-scheme for the overlay page; styles.css switches its colours with it.
  nativeTheme.themeSource = settings.get().theme;

  // Dev, mock and screenshot runs never touch the OS login items.
  const loginItem = createLoginItem(app.isPackaged && !cli.mock && !cli.screenshot, APP_ID);
  if (loginItem.available) {
    try {
      const wanted = settings.get().launchAtLogin;
      const { launchAtLogin, register } = reconcileLoginItem(wanted, loginItem.state());
      if (register) loginItem.set(true);
      if (launchAtLogin !== wanted) settings.update({ launchAtLogin });
    } catch (err) {
      log.error(`Launch at login sync failed: ${describeError(err)}`);
    }
  }

  // Several Claude Code accounts (Phase 6): the default one plus config folders added from the menu
  // or with --claude-config-dir. Each open window shows one of them (Phase 7).
  const home = homedir();
  const startDir = folderFromArgs(process.argv.slice(1), process.cwd());
  const startCodexHome = codexHomeFromArgs(process.argv.slice(1), process.cwd());
  // An account's launch script sets CLAUDE_CONFIG_DIR for its own VS Code and passes it to us with
  // --claude-config-dir too. The option names the account; the inherited variable would also turn
  // the default account into that folder (and reach Open Claude Code's terminal), so drop it. The
  // same for CODEX_HOME and --codex-home (Phase 12).
  if (startDir !== undefined) delete process.env.CLAUDE_CONFIG_DIR;
  if (startCodexHome !== undefined) delete process.env.CODEX_HOME;
  const locationOf = (dir: string | null): ClaudeCodeLocation => claudeCodeLocation(isCodexKey(dir) ? null : dir, process.platform, process.env, home);
  const defaultLocation = locationOf(null);
  /** Codex's own folder: the default ChatGPT account (Phase 12). */
  const defaultCodexDir = defaultCodexHome(process.platform, process.env, home);
  const codexHomeFor = (key: string) => codexHomeOf(key, process.platform, process.env, home);
  const accountStateDir = (dir: string) =>
    join(userData, 'accounts', isCodexKey(dir) ? codexStateKey(dir, process.platform) : accountStateKey(dir, process.platform));
  /**
   * An account's own files: cached snapshot, pace history, notification records (mock runs: memory
   * only). The default Claude account keeps them in userData itself, every other account — ChatGPT
   * ones too — in `userData/accounts/<key>/`.
   */
  const accountFile = (dir: string | null, name: string): string | null =>
    cli.mock ? null : dir === null ? join(userData, name) : join(accountStateDir(dir), name);
  /**
   * Every account as far as it is known (null key = the default Claude account): Claude accounts as
   * their `.claude.json` says, ChatGPT accounts as Codex last said (their cached snapshot): menu and card.
   */
  const accounts = new Map<string | null, ClaudeCodeAccount | null>();
  /** A ChatGPT account as the card shows it (Codex's workspace name in the org line). */
  const fromAccountInfo = (info: AccountInfo | null | undefined): ClaudeCodeAccount | null =>
    info ? { email: info.email, name: info.name, orgName: info.organization, orgUuid: null } : null;
  /** How the log names any account (no folder paths). */
  const logNameOf = (account: string | null) => (isCodexKey(account) ? codexLogName(account, process.platform) : accountLogName(account, process.platform));

  const userAgent = `ClaudeUsage/${app.getVersion()} (${process.platform}; Electron ${process.versions.electron})`;
  const desktopDirs = desktopDataDirs(process.platform, process.env, home);
  let mock: MockSetup | null = null;
  /** Mock runs: pretend an update is ready (`update-ready` scenario), so the dot can be screenshotted. */
  let mockUpdate: UpdateMenuItem | null = null;
  if (cli.mock) {
    mock = createMockSource(cli.mock);
    // Scenarios decide the accounts and windows too, so folders picked in an earlier mock run don't
    // carry over (a window keeps its position when its account comes back).
    const extra = mock.extraWindows.map((w) => w.folder);
    const folders = [...(mock.folder ? [mock.folder] : []), ...extra];
    const before = settings.get().windows;
    settings.update({
      source: mock.mode,
      codexSource: mock.codexMode,
      locked: mock.locked,
      claudeCodeDirs: folders.filter((folder) => !isCodexKey(folder.dir)).map((folder) => folder.dir),
      codexHomes: folders.flatMap((folder) => {
        const dir = isCodexKey(folder.dir) ? codexDirOf(folder.dir) : null;
        return dir === null ? [] : [dir];
      }),
      windows: [mock.folder?.dir ?? null, ...extra.map((folder) => folder.dir)].map((account) => ({
        ...DEFAULT_WINDOW,
        ...before.find((w) => w.account === account),
        account,
      })),
    });
    for (const folder of folders) accounts.set(folder.dir, folder.account);
    if (mock.updateReady) mockUpdate = { label: 'Restart to update to v9.9.9', enabled: true, action: null, prominent: true };
  }
  const compact = cli.compact;
  if (compact !== null) settings.update({ windows: settings.get().windows.map((w) => ({ ...w, compact })) });
  // --claude-config-dir / --codex-home at start: that account's window, or the main window shows it (as in Phase 6).
  for (const account of [
    startDir === undefined ? undefined : resolveAccount(startDir),
    startCodexHome === undefined ? undefined : resolveCodexAccount(startCodexHome),
  ]) {
    if (account === undefined) continue;
    const { windows } = settings.get();
    if (!windows.some((w) => w.account === account)) settings.update({ windows: windows.map((w, i) => (i === 0 ? { ...w, account } : w)) });
  }
  log.info(
    `Claude Usage ${app.getVersion()} starting (${process.platform}, Electron ${process.versions.electron}, ` +
      `${app.isPackaged ? 'installed' : 'dev'}${cli.mock ? `, mock=${cli.mock}` : ''}, source=${settings.get().source}, ` +
      `chatgpt source=${settings.get().codexSource}, windows=${settings.get().windows.map((w) => logNameOf(w.account)).join(' + ')})`,
  );

  /** The open overlay windows, one per account; the first is the main window. */
  const overlays: Overlay[] = [];
  let quitting = false;
  let screenLocked = false;
  let shortcuts: ShortcutsStatus = {
    enabled: false,
    toggle: { accelerator: settings.get().toggleShortcut, registered: false },
    lock: { accelerator: settings.get().lockShortcut, registered: false },
  };
  // Crash loops: windows are rebuilt after a GPU death at most 3 times in 10 minutes; the app
  // restarts itself for a blank overlay at most once per 30 minutes (D60).
  const rebuildBudget = new AttemptBudget(3, 10 * 60_000);
  const relaunchBudget = new AttemptBudget(1, 30 * 60_000);

  // Notices that belong to no account (updates, the test notification); each window's account has
  // its own Notifier with its own records (overlay.ts).
  const notices = new Notifier({ file: null, onClick: () => revealAll(), log: log.write });
  // Virtual desktops (Phase 10): Windows loads koffi when a menu first needs the desktop list (the tray
  // menu, built at startup); macOS and Linux never load it.
  const desktops = new VirtualDesktops({
    platform: process.platform,
    env: process.env,
    ozonePlatform: app.commandLine.getSwitchValue('ozone-platform'),
    ozoneHint: app.commandLine.getSwitchValue('ozone-platform-hint'),
    log: log.write,
  });
  // Updates from GitHub Releases (installed builds only; dev, mock and screenshot runs never update).
  const updater = new Updater({
    mode: updateMode({
      packaged: app.isPackaged,
      devRun: Boolean(cli.mock || cli.screenshot),
      platform: process.platform,
      env: process.env,
    }),
    currentVersion: app.getVersion(),
    log: log.write,
    onChange: () => broadcast(), // the overlay shows a dot while an update waits (D56)
    notify: (notice) => notices.show(notice, notice.opensDownloadPage ? () => updater.openDownloadPage() : undefined),
    openUrl: (url) => void shell.openExternal(url),
    beforeInstall: () => settings.flush(),
    onAppImageMoved: (path) => {
      process.env.APPIMAGE = path;
      try {
        if (loginItem.available && settings.get().launchAtLogin) loginItem.set(true);
      } catch (err) {
        log.error(`Launch at login update failed: ${describeError(err)}`);
      }
    },
  });

  const host: OverlayHost = {
    settings,
    log,
    mock: Boolean(cli.mock),
    screenshot: Boolean(cli.screenshot),
    home,
    locationOf,
    codexHomeOf: codexHomeFor,
    codexInstalled: () => codexBinary() !== null,
    chatGptOffer: () => (overlays.some((o) => o.provider === 'codex') ? null : { signedIn: codexSignedIn() }),
    accountFile,
    accountInfo: (account) => accountInfo(accounts.get(account) ?? null),
    notificationLabel: (account) => (overlays.length > 1 ? shortLabel(account) : null),
    otherBounds: (overlay) => overlays.filter((o) => o !== overlay && !o.win.isDestroyed()).map((o) => o.win.getBounds()),
    canClose: () => overlays.length > 1,
    updateReady: () => (mockUpdate ?? updater.menuItem).prominent,
    unlockShortcut: () => (shortcuts.lock.registered ? shortcutLabel(shortcuts.lock.accelerator, process.platform) : null),
    isQuitting: () => quitting,
    isScreenLocked: () => screenLocked,
    changed: () => updateTray(),
    showMenu: (overlay) => menuFor(overlay).popup({ window: overlay.win }),
    requestClose: (overlay) => closeWindow(overlay, 'window closed'),
    setScale: (scale) => actions.setScale(scale),
    reveal: (overlay) => revealAll(overlay),
    desktops,
    credentialsChanged: () => void readAccounts(),
    claudeCodeInstalled: () => claudeBinary() !== null,
    renewSignIn: (overlay, started) => renewSignIn(overlay, started),
    shownFirstTime: () => {
      updateTray();
      if (cli.screenshot) captureOnce(cli.screenshot);
    },
    blankAfterRebuild: () => {
      if (!relaunchBudget.take()) {
        log.error('Still blank after a rebuild; not restarting again within 30 min (menu → Restart Claude Usage)');
        return;
      }
      log.warn('Restarting the app');
      relaunchApp();
    },
  };

  /** The sources and starting data of a window's account (mock runs: the scenario's). */
  function setupFor(account: string | null, show: boolean): OverlaySetup {
    if (mock) {
      const extra = mock.extraWindows.find((w) => w.folder.dir === account);
      if (extra) return { account, show, sources: () => extra.sources, initialSnapshot: extra.initialSnapshot ?? null, initialHistory: extra.history };
      const { sources, initialSnapshot, history } = mock;
      return { account, show, sources: () => sources, initialSnapshot, initialHistory: history };
    }
    const cache = accountFile(account, 'last-usage.json');
    return {
      account,
      show,
      // Claude's two sources and Codex's two: the window's account decides which ones it asks.
      sources: (overlay) => ({
        'claude-code': new ClaudeCodeSource({
          readCredentials: () => readCredentials(overlay.location),
          fetchUsage: (token) => fetchUsageJson(token, userAgent, log.write),
          readAccount: () => readClaudeCodeAccount(overlay.location),
          now: Date.now,
        }),
        'claude-desktop': new DesktopSource({
          readHistory: () => readDesktopHistory(desktopDirs),
          claudeCodeAccount: () => readClaudeCodeAccount(overlay.location),
          orgMatch: () => (overlay.account !== null ? 'strict' : settings.get().source === 'auto' ? 'if-known' : 'off'),
          now: Date.now,
        }),
        codex: new CodexSource({
          findCodex: () => codexBinary(),
          read: (bin) => readCodex(overlay, bin),
          now: Date.now,
        }),
        'codex-logs': new CodexLogsSource({
          readLatest: () => readCodexLogLimits(overlay.codexHome ?? defaultCodexDir),
          expectedAccountId: () => overlay.service.snapshot?.accountId ?? null,
          logsOnly: () => settings.get().codexSource === 'codex-logs',
          now: Date.now,
        }),
      }),
      initialSnapshot: cache ? loadSnapshot(cache) : null,
    };
  }

  // --- ChatGPT through the user's own Codex (Phase 12) ------------------------------------------------
  // Codex runs hidden for a poll and ends (codex-app-server.ts); it uses and renews its own ChatGPT
  // sign-in. The app never reads Codex's auth.json and never sees a ChatGPT token.
  /** Working folder of the hidden Codex runs: the app's own, so no project's settings apply. */
  const codexRunsDir = join(userData, 'codex-runs');
  /** A found Codex, looked up again after 5 s (the card asks with every state it gets). */
  let codexLookup: { at: number; path: string | null } | null = null;
  function codexBinary(fresh = false): string | null {
    if (mock) return mock.codex.installed ? 'codex' : null;
    if (fresh || !codexLookup || Date.now() - codexLookup.at > 5000) {
      codexLookup = { at: Date.now(), path: findCodexBinary({ platform: process.platform, env: process.env, home }) };
    }
    return codexLookup.path;
  }
  /** Codex is signed in to ChatGPT in its own folder: its `auth.json` exists (never read, hard rule 9). */
  function codexSignedIn(): boolean {
    if (mock) return mock.codex.installed;
    return existsSync(join(defaultCodexDir, CODEX_AUTH_FILE));
  }
  /** The environment of a hidden Codex for a window's account: its CODEX_HOME (added folders). */
  const codexEnvFor = (key: string) => codexEnv(process.env, codexDirOf(key));
  const codexVersions = new Set<string>();

  async function readCodex(overlay: Overlay, bin: string) {
    const key = overlay.account ?? CODEX_DEFAULT_KEY;
    mkdirSync(codexRunsDir, { recursive: true });
    const read = await readCodexUsage(bin, app.getVersion(), { env: codexEnvFor(key), cwd: codexRunsDir });
    const version = read.version ?? 'unknown version';
    if (!codexVersions.has(version)) {
      codexVersions.add(version);
      log.info(`[${overlay.logName}] Reading ChatGPT limits through Codex ${version} (its app server, hidden)`);
    }
    return read;
  }

  function addOverlay(account: string | null, show: boolean): Overlay {
    const overlay = new Overlay(host, setupFor(account, show));
    overlays.push(overlay);
    overlay.start();
    return overlay;
  }

  const actions: Omit<MenuActions, WindowAction> = {
    toggleWindow: () => toggleAll(),
    setCompactMeterVisible: (id, visible) => {
      const others = settings.get().compactHidden.filter((hidden) => hidden !== id);
      settings.update({ compactHidden: visible ? others : [...others, id] });
      broadcast();
    },
    setShowAccount: (on) => {
      settings.update({ showAccount: on });
      broadcast();
    },
    setLocked: (on) => {
      settings.update({ locked: on });
      for (const overlay of overlays) overlay.applyLocked(on);
      log.info(on ? 'Locked (click-through)' : 'Unlocked');
      showAll();
      broadcast();
    },
    setAlwaysOnTop: (on) => {
      settings.update({ alwaysOnTop: on });
      for (const overlay of overlays) overlay.applyAlwaysOnTop(on);
      updateTray();
    },
    setScale: (scale) => {
      if (scale === settings.get().scale) return;
      settings.update({ scale });
      for (const overlay of overlays) overlay.applyScale(scale);
      updateTray();
    },
    setOpacity: (opacity) => {
      settings.update({ opacity });
      for (const overlay of overlays) overlay.holdHover(); // the menu opens over the overlay: show the new value right away
      broadcast();
    },
    setTheme: (theme) => {
      settings.update({ theme });
      nativeTheme.themeSource = theme;
      updateTray();
    },
    setRefreshInterval: (seconds) => {
      settings.update({ refreshIntervalSec: seconds });
      for (const overlay of overlays) overlay.service.reschedule();
      updateTray();
    },
    restart: () => {
      log.info('Restart from the menu');
      relaunchApp();
    },
    setLaunchAtLogin: (on) => {
      let actual = on;
      try {
        loginItem.set(on);
        actual = loginItem.state() === 'on';
      } catch (err) {
        log.error(`Launch at login failed: ${describeError(err)}`);
        actual = !on;
      }
      settings.update({ launchAtLogin: actual });
      updateTray();
    },
    setSource: (mode) => {
      if (mode === settings.get().source) return;
      settings.update({ source: mode });
      log.info(`Source mode → ${mode}`);
      broadcast();
      for (const overlay of overlays) if (overlay.provider === 'claude') overlay.service.sourcesChanged();
    },
    setCodexSource: (mode) => {
      if (mode === settings.get().codexSource) return;
      settings.update({ codexSource: mode });
      log.info(`ChatGPT source mode → ${mode}`);
      broadcast();
      for (const overlay of overlays) if (overlay.provider === 'codex') overlay.service.sourcesChanged();
    },
    showChatGpt: () => openWindow(CODEX_DEFAULT_KEY),
    addCodexAccountBySignIn: () => void addCodexAccountBySignIn(),
    removeCodexHome: (dir) => {
      const key = codexKey(dir);
      const shown = overlays.find((o) => o.account === key);
      if (shown && overlays.length > 1) closeWindow(shown, 'folder removed');
      else if (shown) shown.switchAccount(CODEX_DEFAULT_KEY);
      settings.update({ codexHomes: settings.get().codexHomes.filter((d) => d !== dir) });
      accounts.delete(key);
      if (!cli.mock) rmSync(accountStateDir(key), { recursive: true, force: true });
      log.info('Codex folder removed');
      updateTray();
    },
    codexSignIn: (key) => {
      const overlay = overlays.find((o) => o.account === key);
      if (overlay) void codexSignIn(overlay);
    },
    getCodex: () => void getCodex(),
    openAccountWindow: (key) => openWindow(key),
    removeClaudeCodeDir: (dir) => {
      const shown = overlays.find((o) => o.account === dir);
      if (shown && overlays.length > 1) closeWindow(shown, 'folder removed');
      else if (shown) switchAccount(shown, null);
      settings.update({ claudeCodeDirs: settings.get().claudeCodeDirs.filter((d) => d !== dir) });
      accounts.delete(dir);
      // Its cached snapshot, pace history and notification records go with it.
      if (!cli.mock) rmSync(accountStateDir(dir), { recursive: true, force: true });
      log.info('Claude Code account folder removed');
      updateTray();
    },
    setNotifyAt: (threshold, on) => {
      const others = settings.get().notifyAt.filter((t) => t !== threshold);
      settings.update({ notifyAt: on ? [...others, threshold] : others });
      updateTray();
    },
    setNotifyReset: (on) => {
      settings.update({ notifyReset: on });
      updateTray();
    },
    testNotification: () => notices.test(),
    setShortcutsEnabled: (on) => {
      settings.update({ shortcutsEnabled: on });
      applyShortcuts();
      broadcast();
    },
    openClaudeCode: (dir) => overlays.find((o) => o.account === dir)?.openClaudeCode(),
    signIn: (dir) => {
      const overlay = overlays.find((o) => o.account === dir);
      if (overlay) void signIn(overlay);
    },
    installClaudeCode: (dir) => {
      const overlay = overlays.find((o) => o.account === dir);
      if (overlay) void installFor(overlay);
    },
    addAccountBySignIn: () => void addAccountBySignIn(),
    setAutoRenew: (on) => {
      // Turning it on again also gives accounts whose renewal stopped another try.
      settings.update({ autoRenew: on, renewStopped: on ? [] : settings.get().renewStopped });
      log.info(`Renew sign-in automatically → ${on ? 'on' : 'off'}`);
      if (on) for (const overlay of overlays) overlay.maybeRenew();
      updateTray();
    },
    openSettingsFolder: () => void shell.openPath(userData),
    openLogsFolder: () => {
      mkdirSync(log.dir, { recursive: true });
      void shell.openPath(log.dir);
    },
    checkForUpdates: () => updater.checkNow(),
    installUpdate: () => updater.install(),
    openUpdateDownloadPage: () => updater.openDownloadPage(),
    showAbout: () => void showAbout(),
    quit: () => app.quit(),
  };

  /**
   * The menu of one window: its ⋯ button, a right-click, and its own tray icon (one per window, D102).
   * Its window items (compact mode, refresh, account, position) act on that window.
   */
  function menuFor(target: Overlay): Menu {
    target.syncDesktop(); // the menu shows where the window really is
    const current = settings.get();
    const { status, claudeCode, codex } = target.state();
    const weeklyMeters = (target.service.snapshot?.meters ?? []).filter((meter) => meter.group === 'weekly');
    const claudeAction = target.provider === 'claude' ? claudeCodeAction(status, claudeCode) : null;
    const claudeCodeActions = claudeAction
      ? [{ dir: target.account, action: claudeAction, label: { open: 'Open Claude Code', 'sign-in': 'Sign in to Claude Code…', install: 'Install Claude Code…' }[claudeAction] }]
      : [];
    const chatGptAction = target.provider === 'codex' && target.account !== null ? codexAction(status, codex) : null;
    const codexActions =
      chatGptAction && target.account !== null
        ? [{ key: target.account, action: chatGptAction, label: chatGptAction === 'sign-in' ? 'Sign in to ChatGPT…' : 'Get Codex…' }]
        : [];
    // Windows has the desktop picker (Phase 11); macOS / Linux X11 the window's two radio items.
    const desktopSupport = desktops.support;
    const desktopEntries = desktopMenuEntries({ support: desktopSupport, platform: process.platform, desktops: [], selected: target.view.desktops });
    return buildMenu(
      current,
      {
        windowVisible: overlays.some((o) => o.isVisibleHere()),
        windowCount: overlays.length,
        compact: target.view.compact,
        loginItemAvailable: loginItem.available,
        weeklyMeters: weeklyMeters.map(({ id, label }) => ({ id, label })),
        accounts: accountMenuEntries({
          dirs: current.claudeCodeDirs,
          selected: target.account,
          windows: overlays.map((o) => o.account),
          defaultDir: defaultLocation.dir,
          emailOf: (dir) => accounts.get(dir)?.email ?? null,
          showEmail: current.showAccount,
          home,
          platform: process.platform,
        }),
        claudeCodeActions,
        renewStopped: current.renewStopped.map((stop) => shortLabel(stop.account)),
        codexAccounts: codexMenuEntries({
          homes: current.codexHomes,
          selected: target.account,
          windows: overlays.map((o) => o.account),
          defaultHome: defaultCodexDir,
          emailOf: (key) => accounts.get(key)?.email ?? null,
          showEmail: current.showAccount,
          home,
          platform: process.platform,
        }),
        codexActions,
        providers: { claude: target.provider === 'claude', codex: target.provider === 'codex' },
        shortcuts,
        notificationsSupported: notices.supported,
        update: mockUpdate ?? updater.menuItem,
        desktops: { title: desktopMenuTitle(process.platform), picker: desktopSupport === 'list', entries: desktopEntries },
      },
      {
        ...actions,
        closeWindow: () => closeWindow(target, 'menu'),
        refresh: () => target.refresh(),
        setCompact: (on) => {
          target.setCompact(on);
          updateTray();
        },
        setClaudeCodeDir: (dir) => switchAccount(target, dir),
        addClaudeCodeDir: () => void addClaudeCodeDir(target),
        setCodexAccount: (key) => switchToAccount(target, key),
        addCodexHome: () => void addCodexHome(target),
        moveToDisplay: (displayId) => {
          const display = screen.getAllDisplays().find((d) => d.id === displayId);
          if (display) target.moveToDisplay(display);
          showAll();
        },
        resetPosition: () => {
          target.resetPosition();
          showAll();
        },
        setDesktops: (set) => setDesktops(target, set),
        openDesktopPicker: () => picker.open(windowKey(target)),
      },
    );
  }

  /**
   * One tray icon per window (D102), created and removed with the windows. A left click shows or
   * hides that window; hovering an icon rebuilds the menus, so a right-click shows the desktops as
   * they are now.
   */
  const trays = new Map<Overlay, TrayController>();

  function updateTray(): void {
    watchDesktops();
    // A ChatGPT account is known from what Codex says when its window polls (no file to read, Phase 12).
    for (const o of overlays) {
      const info = o.provider === 'codex' ? o.service.snapshot?.account : undefined;
      if (info) accounts.set(o.account, fromAccountInfo(info));
    }
    // Once a ChatGPT window was open, the app never opens one on its own again (D101).
    if (!settings.get().chatGptShown && overlays.some((o) => o.provider === 'codex')) settings.update({ chatGptShown: true });
    for (const [overlay, icon] of trays) {
      if (overlays.includes(overlay)) continue;
      icon.destroy();
      trays.delete(overlay);
    }
    const updateReady = (mockUpdate ?? updater.menuItem).prominent;
    overlays.forEach((overlay, i) => {
      let icon = trays.get(overlay);
      if (!icon) {
        icon = new TrayController(
          () => toggleOne(overlay),
          () => updateTray(),
        );
        trays.set(overlay, icon);
      }
      // The update dot only on the main window's icon: five dots would be noise (D56).
      icon.update({ state: overlay.state(), who: shortLabel(overlay.account) }, updateReady && i === 0, menuFor(overlay));
    });
  }

  /** Menu → *Show on desktop* (macOS / Linux) or a checkbox of the desktop picker (Windows): the window goes to its new desktops. */
  function setDesktops(overlay: Overlay, set: DesktopSet): void {
    overlay.setDesktops(set);
    showAll(); // a hidden window goes straight to its desktops
    updateTray();
  }

  /** A window in the desktop picker: its account's folder, '' for the default account (Phase 11). */
  function windowKey(overlay: Overlay): string {
    return overlay.account ?? '';
  }

  // The desktop picker (Windows, Phase 11): a row per window, the desktop list read fresh each time.
  const picker = new DesktopPicker({
    state: (focus) =>
      desktopPickerState(
        overlays.map((o) => ({ key: windowKey(o), label: shortLabel(o.account), set: o.view.desktops })),
        desktops.list(),
        focus,
      ),
    pick: (row, column) => {
      const overlay = overlays.find((o) => windowKey(o) === row);
      const next = overlay ? pickDesktop(overlay.view.desktops, column, desktops.list()) : undefined;
      if (overlay && next !== undefined) setDesktops(overlay, next);
    },
    scale: () => settings.get().scale,
  });

  /**
   * A window on several desktops follows the user among them (Phase 11): desktop switches are watched
   * (Windows) while there is such a window. Called with every tray update, which follows every change
   * of the windows and their settings; switching the watch on or off only happens when that changes.
   */
  function watchDesktops(): void {
    desktops.watch(overlays.some((o) => o.onSeveralDesktops), () => {
      for (const overlay of overlays) overlay.followDesktop();
      updateTray(); // the desktop list may have changed too
      picker.refresh();
    });
  }

  function broadcast(): void {
    for (const overlay of overlays) overlay.send();
    updateTray();
    picker.refresh(); // a window opened or closed, or its account changed
  }

  function applyShortcuts(): void {
    const current = settings.get();
    shortcuts = registerShortcuts(
      // Screenshot runs never grab keys (they may run next to the real app).
      { enabled: current.shortcutsEnabled && !cli.screenshot, toggle: current.toggleShortcut, lock: current.lockShortcut },
      { toggle: () => toggleAll(), lock: () => actions.setLocked(!settings.get().locked) },
      log.write,
    );
  }
  applyShortcuts();

  // --- Windows (one per account, Phase 7) --------------------------------------------------------
  /** Shows every hidden overlay window, each on its own desktop (lock, menu actions, …). */
  function showAll(): void {
    const hidden = overlays.filter((o) => !o.isVisible());
    if (hidden.length === 0) return;
    for (const overlay of hidden) overlay.show();
    log.info('Overlay shown');
    updateTray();
  }

  /**
   * The user asked to see the overlay (tray click, shortcut, *Show overlay*, a notification, starting
   * the app again): every window shows, and when none of them can be seen on this desktop, the one
   * asked about — else the first — is activated, which takes Windows to its desktop (Phase 10).
   */
  function revealAll(preferred?: Overlay): void {
    showAll();
    if (overlays.some((o) => o.isVisibleHere())) return;
    const there = preferred && overlays.includes(preferred) && preferred.isVisible() ? preferred : overlays.find((o) => o.isVisible());
    there?.activate();
  }

  /**
   * Show / hide, all windows together. A window on another virtual desktop counts as hidden, so a
   * click never hides a window the user can't see: with nothing on this desktop it shows them.
   */
  function toggleAll(): void {
    const here = overlays.filter((o) => o.isVisibleHere());
    if (here.length === 0) {
      revealAll();
      return;
    }
    for (const overlay of here) overlay.hide();
    log.info('Overlay hidden');
    updateTray();
  }

  /**
   * A click on a window's own tray icon (D102): shows or hides that window alone. Hidden, or on
   * another virtual desktop, it is shown — and activated when it still can't be seen here (Phase 10).
   */
  function toggleOne(overlay: Overlay): void {
    if (!overlays.includes(overlay)) return;
    if (overlay.isVisibleHere()) {
      overlay.hide();
      log.info(`[${overlay.logName}] Overlay hidden (its tray icon)`);
    } else {
      overlay.show();
      if (!overlay.isVisibleHere()) overlay.activate();
      log.info(`[${overlay.logName}] Overlay shown (its tray icon)`);
    }
    updateTray();
  }

  /** Opens a window of its own for an account, next to the others (or shows the one it has). */
  function openWindow(account: string | null): void {
    if (!overlays.some((o) => o.account === account)) {
      settings.update({ windows: [...settings.get().windows, { ...DEFAULT_WINDOW, account }] });
      const overlay = addOverlay(account, true);
      log.info(`[${overlay.logName}] Overlay window opened`);
      broadcast(); // the others get their close button
    }
    showAll();
  }

  /** Closes one account's window for good (× button, menu, Alt+F4) — the last one is only hidden. */
  function closeWindow(overlay: Overlay, how: string): void {
    if (overlays.length <= 1) {
      overlay.hide();
      log.info(`Overlay hidden (${how})`);
      updateTray();
      return;
    }
    overlays.splice(overlays.indexOf(overlay), 1);
    overlay.dispose();
    settings.update({ windows: settings.get().windows.filter((w) => w.account !== overlay.account) });
    log.info(`[${overlay.logName}] Overlay window closed (${how})`);
    broadcast(); // with one window left, it loses its close button
  }

  // --- Claude Code accounts -----------------------------------------------------------------------
  /** --claude-config-dir from a command line: an existing folder, null for the default, else undefined. */
  function folderFromArgs(argv: readonly string[], cwd: string): string | null | undefined {
    const dir = configDirArg(argv, cwd, process.platform);
    if (typeof dir === 'string' && !existsSync(dir)) {
      log.warn('--claude-config-dir: that folder does not exist; ignored');
      return undefined;
    }
    return dir;
  }

  /** The account a folder stands for (null = the default one); a new folder is added to the list. */
  function resolveAccount(dir: string | null): string | null {
    const { claudeCodeDirs, account } = chooseFolder(settings.get().claudeCodeDirs, dir, defaultLocation.dir, process.platform);
    settings.update({ claudeCodeDirs });
    return account;
  }

  /**
   * Shows another account (an added config folder, or null for the default one) in `overlay`,
   * adding the folder when it is new. An account that has a window of its own is shown there instead.
   */
  function switchAccount(overlay: Overlay, dir: string | null): void {
    switchToAccount(overlay, resolveAccount(dir));
  }

  /**
   * Shows an account (its key: a Claude Code folder, null, or a ChatGPT account `codex:…`) in
   * `overlay` — from Claude to ChatGPT and back too (Phase 12). One with a window of its own is shown there.
   */
  function switchToAccount(overlay: Overlay, account: string | null): void {
    if (overlays.some((o) => o !== overlay && o.account === account)) {
      showAll();
      updateTray();
      return;
    }
    overlay.switchAccount(account);
    broadcast(); // the menus' Source choices and the tray follow the window's kind
    void readAccounts();
  }

  /** --codex-home from a command line: an existing folder, null for the default, else undefined (Phase 12). */
  function codexHomeFromArgs(argv: readonly string[], cwd: string): string | null | undefined {
    const dir = codexHomeArg(argv, cwd, process.platform);
    if (typeof dir === 'string' && !existsSync(dir)) {
      log.warn('--codex-home: that folder does not exist; ignored');
      return undefined;
    }
    return dir;
  }

  /** The ChatGPT account a Codex folder stands for (its key); a new folder is added to the list. */
  function resolveCodexAccount(dir: string | null): string {
    const { codexHomes, key } = chooseCodexFolder(settings.get().codexHomes, dir, defaultCodexDir, process.platform);
    settings.update({ codexHomes });
    return key;
  }

  /**
   * Menu → ChatGPT account → Add Codex folder…: a CODEX_HOME the user already uses (with a warning
   * when it has no Codex files). The window whose menu it was shows it; without one it gets its own.
   */
  async function addCodexHome(target: Overlay | null): Promise<void> {
    const result = await dialog.showOpenDialog({
      title: 'Add a Codex folder',
      message: 'Choose the folder that CODEX_HOME points to for that ChatGPT account.',
      buttonLabel: 'Add folder',
      defaultPath: home,
      properties: ['openDirectory', 'showHiddenFiles', 'dontAddToRecent'],
    });
    const picked = result.canceled ? undefined : result.filePaths[0];
    if (!picked) return;
    const dir = normalizeFolder(picked, process.platform);
    if (![CODEX_AUTH_FILE, 'config.toml', 'sessions'].some((name) => existsSync(join(dir, name)))) {
      const { response } = await dialog.showMessageBox({
        type: 'warning',
        title: 'Claude Usage',
        message: 'No Codex files in this folder',
        detail:
          `${dir} has no auth.json, config.toml or sessions folder.\n\n` +
          'Pick the folder that CODEX_HOME is set to for that account, or use ChatGPT account → Add account (sign in)… instead.',
        buttons: ['Add anyway', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
        noLink: true,
      });
      if (response !== 0) return;
    }
    const key = resolveCodexAccount(dir);
    if (target && overlays.includes(target)) switchToAccount(target, key);
    else openWindow(key);
  }

  /**
   * Menu → Add folder…: a folder picker, with a warning when the folder has no Claude Code files.
   * The window whose menu it was shows it; without one it gets its own window.
   */
  async function addClaudeCodeDir(target: Overlay | null): Promise<void> {
    const result = await dialog.showOpenDialog({
      title: 'Add a Claude Code config folder',
      message: 'Choose the folder that CLAUDE_CONFIG_DIR points to for that account.',
      buttonLabel: 'Add folder',
      defaultPath: home,
      properties: ['openDirectory', 'showHiddenFiles', 'dontAddToRecent'],
    });
    const picked = result.canceled ? undefined : result.filePaths[0];
    if (!picked) return;
    const dir = normalizeFolder(picked, process.platform);
    if (!['.claude.json', '.credentials.json'].some((name) => existsSync(join(dir, name)))) {
      const { response } = await dialog.showMessageBox({
        type: 'warning',
        title: 'Claude Usage',
        message: 'No Claude Code sign-in in this folder',
        detail:
          `${dir} has no .claude.json or .credentials.json.\n\n` +
          'Pick the folder that CLAUDE_CONFIG_DIR is set to for that account, or sign in to Claude Code ' +
          'with that folder first.',
        buttons: ['Add anyway', 'Cancel'],
        defaultId: 1,
        cancelId: 1,
      });
      if (response !== 0) return;
    }
    if (target && overlays.includes(target)) switchAccount(target, dir);
    else {
      openWindow(resolveAccount(dir));
      void readAccounts();
    }
  }

  /**
   * Reads every Claude account's `.claude.json` (no secrets) for the menu and the cards; a ChatGPT
   * account is known from what Codex last said (its window's snapshot, else its cached one). Mock runs: none.
   */
  async function readAccounts(): Promise<void> {
    if (cli.mock) return;
    const dirs = [null, ...settings.get().claudeCodeDirs];
    const read = await Promise.all(dirs.map((dir) => readClaudeCodeAccount(locationOf(dir))));
    dirs.forEach((dir, i) => accounts.set(dir, read[i] ?? null));
    for (const key of [CODEX_DEFAULT_KEY, ...settings.get().codexHomes.map((dir) => codexKey(dir))]) {
      const shown = overlays.find((o) => o.account === key)?.service.snapshot;
      const cache = accountFile(key, 'last-usage.json');
      const info = (shown ?? (cache ? loadSnapshot(cache) : null))?.account;
      accounts.set(key, fromAccountInfo(info));
    }
    broadcast();
  }

  /** An account where space is tight (tray tooltip, notifications, menu items): e-mail or folder; ChatGPT ones say so. */
  function shortLabel(account: string | null): string {
    const snapshotEmail = overlays.find((o) => o.account === account)?.service.snapshot?.account?.email ?? null;
    if (isCodexKey(account)) return codexShortLabel(account, snapshotEmail ?? accounts.get(account)?.email ?? null, settings.get().showAccount, home, process.platform);
    return accountShortLabel(account, accounts.get(account)?.email ?? snapshotEmail, settings.get().showAccount, home, process.platform);
  }

  // --- Signing in through Claude Code, installing it, renewing its sign-in (Phase 8) ----------------
  // Always the user's own, unmodified Claude Code: the overlay never offers a login of its own, never
  // sees a password or session, and never refreshes or writes a token (D3, D28).
  const openExternal = (url: string) => shell.openExternal(url);
  /** A found Claude Code, looked up again after 5 s (the card asks with every state it gets). */
  let claudeLookup: { at: number; path: string | null } | null = null;
  function claudeBinary(fresh = false): string | null {
    if (mock) return mock.claudeCode.installed ? 'claude' : null;
    if (fresh || !claudeLookup || Date.now() - claudeLookup.at > 5000) {
      claudeLookup = { at: Date.now(), path: findClaudeBinary({ platform: process.platform, env: process.env, home }) };
    }
    return claudeLookup.path;
  }

  function terminalFacts(configDir: string | null): TerminalFacts {
    return { platform: process.platform, home, configDir, tempDir: tmpdir(), linuxTerminal: findLinuxTerminal(process.platform, process.env) };
  }

  /** Linux without a known terminal emulator: say what to run instead. */
  async function noTerminal(command: string): Promise<void> {
    const { response } = await dialog.showMessageBox({
      type: 'info',
      title: 'Claude Usage',
      message: 'No terminal program found',
      detail: `Claude Usage opens x-terminal-emulator, gnome-terminal, konsole, xfce4-terminal or xterm, and none of them is installed. Run this in a terminal yourself:\n\n    ${command}`,
      buttons: ['OK', 'Open setup page'],
      noLink: true,
    });
    if (response === 1) void openExternal(CLAUDE_CODE_SETUP_URL);
  }

  /**
   * *Sign in* (banner, menu): a terminal runs `claude auth login` for this window's account; Claude
   * Code opens the browser and stores the sign-in where the overlay reads it (watched meanwhile).
   * Without a Claude Code, the Install dialog comes first.
   */
  async function signIn(overlay: Overlay): Promise<void> {
    if (mock) return void log.info('Sign in: not started in mock runs');
    const claude = claudeBinary(true);
    if (!claude) return installFor(overlay);
    const known = await readClaudeCodeAccount(overlay.location);
    // The default account is Claude Code's own: signing in there changes it for VS Code and the terminals too.
    if (overlay.account === null && known !== null) {
      const who = known.email ?? 'the same account';
      const { response } = await dialog.showMessageBox({
        type: 'question',
        title: 'Claude Usage',
        message: 'Sign in to Claude Code again?',
        detail:
          `This signs in Claude Code itself on this computer — the sign-in that VS Code and your terminals use too. ` +
          `Sign in with ${who} to keep that account; another Claude account would replace it there as well.\n\n` +
          'To see another account next to this one, use Claude Code account → Add account (sign in)… instead.',
        buttons: ['Sign in', 'Cancel'],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      });
      if (response !== 0) return;
    }
    const plan = planTerminalJob(terminalFacts(overlay.account === null ? null : overlay.location.dir), { kind: 'sign-in', claude, email: known?.email ?? null });
    if (!plan) return noTerminal('claude auth login');
    const terminal = await runLaunchPlan(plan, `[${overlay.logName}] Sign in`, openExternal, log.write);
    overlay.watchSignIn(plan.kind === 'spawn' && plan.waits ? terminal : null);
  }

  /** *Install Claude Code* for a window's account: installer, then its sign-in, watched like *Sign in*. */
  async function installFor(overlay: Overlay): Promise<void> {
    if (mock) return void log.info('Install Claude Code: not started in mock runs');
    const terminal = await installClaudeCode(overlay.account === null ? null : overlay.location.dir, `[${overlay.logName}]`);
    if (terminal !== 'cancelled') overlay.watchSignIn(terminal);
  }

  /**
   * Explains, then (on OK) opens a terminal that runs Anthropic's official installer and signs the
   * installed Claude Code in (for `configDir`, null = the default account). Nothing is installed
   * without the user's click, and nothing is bundled. Returns the terminal's process when its exit
   * means the window was closed (Windows), null when that can't be told, 'cancelled' otherwise.
   */
  async function installClaudeCode(configDir: string | null, tag: string): Promise<ChildProcess | null | 'cancelled'> {
    const windows = process.platform === 'win32';
    const command = windows ? INSTALL_COMMANDS.windows : INSTALL_COMMANDS.unix;
    const { response } = await dialog.showMessageBox({
      type: 'info',
      title: 'Install Claude Code',
      message: 'Install Claude Code to sign in',
      detail: [
        "Claude Usage shows your limits through Claude Code, Anthropic's coding tool — it never signs in by itself.",
        '',
        "A terminal window will run Anthropic's official installer:",
        '',
        `    ${command}`,
        '',
        `It installs Claude Code for your user, without admin rights (into ${windows ? '%USERPROFILE%\\.local\\bin' : '~/.local/bin'}). ` +
          'Then Claude Code opens your browser: sign in to your Claude account there.',
        '',
        "Claude Code needs a Pro, Max, Team or Enterprise plan; the free plan doesn't include it.",
      ].join('\n'),
      buttons: ['Install', 'Open setup page', 'Cancel'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    if (response === 1) void openExternal(CLAUDE_CODE_SETUP_URL);
    if (response !== 0) return 'cancelled';
    const plan = planTerminalJob(terminalFacts(configDir), { kind: 'install' });
    if (!plan) {
      await noTerminal(command);
      return 'cancelled';
    }
    const terminal = await runLaunchPlan(plan, `${tag} Install Claude Code`, openExternal, log.write);
    claudeLookup = null;
    return plan.kind === 'spawn' && plan.waits ? terminal : null;
  }

  /** The new account of *Add account (sign in)…* while its sign-in runs (one at a time). */
  let pendingAccount: { dir: string; deadline: number; timer: NodeJS.Timeout } | null = null;

  /**
   * *Add account (sign in)…*: the app makes a new config folder (nextAccountFolder), Claude Code
   * signs in with it in a terminal, and once it has, the account is added and gets a window of its
   * own (Phase 7). A folder left without a sign-in is removed again.
   */
  async function addAccountBySignIn(): Promise<void> {
    if (mock) return void log.info('Add account (sign in): not started in mock runs');
    if (pendingAccount) {
      await dialog.showMessageBox({
        type: 'info',
        title: 'Claude Usage',
        message: 'A sign-in is already open',
        detail: 'Finish the sign-in for the new account in its terminal window (or close that window) first.',
        buttons: ['OK'],
      });
      return;
    }
    const dir = nextAccountFolder(home, settings.get().claudeCodeDirs, process.platform, existsSync);
    try {
      mkdirSync(dir, { recursive: true });
    } catch (err) {
      log.error(`Add account: could not create its folder: ${describeError(err)}`);
      return;
    }
    const tag = '[new account]';
    const claude = claudeBinary(true);
    let terminal: ChildProcess | null;
    if (claude) {
      const plan = planTerminalJob(terminalFacts(dir), { kind: 'sign-in', claude, email: null });
      if (!plan) {
        removeUnusedFolder(dir);
        return noTerminal(`CLAUDE_CONFIG_DIR="${dir}" claude auth login`);
      }
      const child = await runLaunchPlan(plan, `${tag} Sign in`, openExternal, log.write);
      terminal = plan.kind === 'spawn' && plan.waits ? child : null;
    } else {
      const installed = await installClaudeCode(dir, tag);
      if (installed === 'cancelled') return removeUnusedFolder(dir);
      terminal = installed;
    }
    const pending = { dir, deadline: Date.now() + NEW_ACCOUNT_WAIT_MS, timer: setInterval(() => checkNewAccount(false), 2000) };
    pendingAccount = pending;
    terminal?.on('exit', () => setTimeout(() => checkNewAccount(true), 3000)); // Claude Code may still be writing
  }

  /** The new account signed in → add it and open its window; closed / timed out without → remove its folder. */
  function checkNewAccount(terminalClosed: boolean): void {
    const pending = pendingAccount;
    if (!pending) return;
    const signedIn = signedInThere(pending.dir);
    if (!signedIn && !terminalClosed && Date.now() < pending.deadline) return;
    clearInterval(pending.timer);
    pendingAccount = null;
    if (!signedIn) {
      removeUnusedFolder(pending.dir);
      log.info(`New account: no sign-in (${terminalClosed ? 'its terminal was closed' : 'nothing after 15 min'}); its folder was removed again`);
      return;
    }
    const account = resolveAccount(pending.dir);
    log.info(`[${accountLogName(account, process.platform)}] New account signed in`);
    openWindow(account);
    void readAccounts();
  }

  /** Claude Code has signed in with this config folder (its account file names the account; macOS keeps the token in the Keychain). */
  function signedInThere(dir: string): boolean {
    let accountText = '';
    try {
      accountText = readFileSync(join(dir, '.claude.json'), 'utf8');
    } catch {
      // no account file yet
    }
    return existsSync(join(dir, '.credentials.json')) || parseClaudeCodeAccount(accountText) !== null;
  }

  /** Removes a folder made for a new account, unless Claude Code signed in there after all. */
  function removeUnusedFolder(dir: string): void {
    if (signedInThere(dir)) return;
    try {
      rmSync(dir, { recursive: true, force: true });
    } catch (err) {
      log.warn(`Could not remove an unused account folder: ${describeError(err)}`);
    }
  }

  // Background renewal: claude-code-renewal.ts explains why `/usage` never reaches the model.
  /** Working folder of the hidden runs: the app's own, so no project's settings apply. */
  const renewalCwd = join(userData, 'claude-code-runs');
  /** Claude Code versions by binary (path + modification time): `claude --version` once per binary. */
  const claudeVersions = new Map<string, string | null>();
  /** Config folders a hidden run is going on for. */
  const renewingDirs = new Set<string>();
  const loggedOnce = new Set<string>();
  const logOnce = (key: string, level: 'info' | 'warn', line: string) => {
    if (loggedOnce.has(key)) return;
    loggedOnce.add(key);
    log.write(level, line);
  };

  async function claudeVersion(claude: string, env: NodeJS.ProcessEnv): Promise<string | null> {
    let key = claude;
    try {
      key += `|${statSync(claude).mtimeMs}`;
    } catch {
      return null;
    }
    if (!claudeVersions.has(key)) claudeVersions.set(key, await readClaudeVersion(claude, env));
    return claudeVersions.get(key) ?? null;
  }

  async function renewSignIn(overlay: Overlay, started: () => void): Promise<RenewalResult | null> {
    if (mock) {
      if (!mock.claudeCode.renewing) return null;
      started();
      return new Promise<never>(() => {}); // the `renewing` scenario: renewing for good
    }
    if (cli.screenshot) return null;
    const account = overlay.account;
    const tag = `[${overlay.logName}]`;
    const runDir = overlay.location.dir;
    const configDir = account === null ? null : runDir;
    const claude = claudeBinary(true);
    if (!claude || !net.isOnline() || renewingDirs.has(runDir)) return null;
    const env = renewalEnv(process.env, configDir);
    const version = await claudeVersion(claude, env);
    const parsed = version === null ? null : parseClaudeVersion(version);
    if (version === null || !parsed || !versionAtLeast(parsed, MIN_RENEWAL_VERSION)) {
      logOnce(`old:${version}`, 'info', `Claude Code ${version ?? '(unknown version)'} is older than ${MIN_RENEWAL_VERSION.join('.')}: no background renewal with it — update Claude Code`);
      return null;
    }
    const stop = settings.get().renewStopped.find((s) => s.account === account);
    if (stop?.claudeVersion === version) return null;
    mkdirSync(renewalCwd, { recursive: true });
    if (usagePathClash(renewalCwd, process.platform, existsSync)) {
      logOnce('clash', 'warn', 'A file or folder named "usage" at the root of the drive would turn /usage into a prompt: no background renewal');
      return null;
    }
    renewingDirs.add(runDir);
    log.info(`${tag} Sign-in expired: letting Claude Code ${version} renew it (its local /usage command, hidden)`);
    started();
    const startedAt = Date.now();
    try {
      const run = await runHidden(claude, RENEWAL_ARGS, { cwd: renewalCwd, env, timeoutMs: RENEW_TIMEOUT_MS, platform: process.platform });
      const result = renewalResult(run);
      const took = `${((Date.now() - startedAt) / 1000).toFixed(1)} s`;
      if (result.kind === 'renewed') log.info(`${tag} Renewal: Claude Code answered with its usage in ${took}`);
      else if (result.kind === 'no-usage') log.warn(`${tag} Renewal: Claude Code ran /usage but had no plan usage to show — its sign-in didn't renew`);
      else if (result.kind === 'signed-out') log.warn(`${tag} Renewal: Claude Code says the account isn't signed in ("${result.excerpt}") — sign in again`);
      else if (result.kind === 'failed') log.warn(`${tag} Renewal didn't run through: ${result.detail}`);
      else {
        log.error(
          `${tag} Renewal: unexpected answer from Claude Code ${version} ("${result.excerpt}"); background renewal stopped for this ` +
            'account until Claude Code is updated or Renew sign-in automatically is switched on again',
        );
        settings.update({ renewStopped: [...settings.get().renewStopped.filter((s) => s.account !== account), { account, claudeVersion: version }] });
        updateTray();
      }
      return result;
    } finally {
      renewingDirs.delete(runDir);
    }
  }

  // --- Signing in to ChatGPT through Codex, getting Codex (Phase 12) --------------------------------
  // Codex's own sign-in: its app server gives the URL of ChatGPT's sign-in page, the user's browser
  // shows it, and Codex's local callback stores the sign-in in the account's Codex folder. The app
  // only opens the page and waits for Codex's result — it never sees a password, a code or a token.
  /** Sign-ins open in the browser, by account key (one per account). */
  const codexLogins = new Map<string, CodexLogin>();

  /**
   * Starts Codex's ChatGPT sign-in for an account key and opens its page (`opened` is called then);
   * resolves with the result, or null when it didn't start.
   */
  async function runCodexLogin(key: string, tag: string, opened: () => void = () => {}): Promise<{ success: boolean; error: string | null } | null> {
    const bin = codexBinary(true);
    if (!bin) {
      void getCodex();
      return null;
    }
    const running = codexLogins.get(key);
    if (running) {
      void openExternal(running.authUrl); // the page again (the user may have closed it)
      return null;
    }
    mkdirSync(codexRunsDir, { recursive: true });
    let login: CodexLogin;
    try {
      login = await startCodexLogin(bin, app.getVersion(), { env: codexEnvFor(key), cwd: codexRunsDir });
    } catch (err) {
      log.warn(`${tag} ChatGPT sign-in through Codex didn't start: ${describeError(err)}`);
      void dialog.showMessageBox({
        type: 'warning',
        title: 'Claude Usage',
        message: 'Codex couldn’t start the ChatGPT sign-in',
        detail: `${describeError(err)}\n\nUpdate Codex, or sign in with "codex login" in a terminal.`,
        buttons: ['OK'],
      });
      return null;
    }
    codexLogins.set(key, login);
    log.info(`${tag} ChatGPT sign-in through Codex: opened in the browser`);
    void openExternal(login.authUrl);
    opened();
    const result = await login.done;
    codexLogins.delete(key);
    log.info(`${tag} ChatGPT sign-in through Codex: ${result.success ? 'signed in' : `not signed in (${result.error ?? 'no reason given'})`}`);
    return result;
  }

  /** *Sign in* on a ChatGPT card (or its menu item). */
  async function codexSignIn(overlay: Overlay): Promise<void> {
    if (mock) return void log.info('ChatGPT sign-in: not started in mock runs');
    const key = overlay.account;
    if (!isCodexKey(key)) return;
    const known = overlay.service.snapshot?.account?.email ?? accounts.get(key)?.email ?? null;
    // Codex's default folder is Codex's own sign-in: the command-line tool, the app and the editors use it too.
    if (key === CODEX_DEFAULT_KEY && overlay.service.status.kind === 'ok' && !codexLogins.has(key)) {
      const { response } = await dialog.showMessageBox({
        type: 'question',
        title: 'Claude Usage',
        message: 'Sign in to ChatGPT in Codex again?',
        detail:
          'This signs in Codex itself on this computer — the sign-in that the Codex app, the command line and your editors use too. ' +
          `Sign in with ${known ?? 'the same account'} to keep that account; another ChatGPT account would replace it there as well.\n\n` +
          'To see another ChatGPT account next to this one, use ChatGPT account → Add account (sign in)… instead.',
        buttons: ['Sign in', 'Cancel'],
        defaultId: 0,
        cancelId: 1,
        noLink: true,
      });
      if (response !== 0) return;
    }
    const target = () => overlays.find((o) => o.account === key);
    // The card says "finish signing in in your browser" while Codex waits for it.
    const result = await runCodexLogin(key, `[${overlay.logName}]`, () => target()?.setCodexSigningIn(true));
    target()?.setCodexSigningIn(false);
    if (result && !result.success && result.error && !/cancel/i.test(result.error)) {
      void dialog.showMessageBox({ type: 'warning', title: 'Claude Usage', message: 'ChatGPT sign-in didn’t finish', detail: `Codex says: ${result.error}`, buttons: ['OK'] });
    }
  }

  /** The new ChatGPT account of *Add account (sign in)…* while its sign-in runs (one at a time). */
  let pendingCodexAccount: string | null = null;

  /**
   * ChatGPT account → *Add account (sign in)…*: the app makes a new Codex folder (nextCodexFolder),
   * Codex signs in with it through the browser, and once it has, the account is added and gets a
   * window of its own. A folder left without a sign-in is removed again.
   */
  async function addCodexAccountBySignIn(): Promise<void> {
    if (mock) return void log.info('Add ChatGPT account (sign in): not started in mock runs');
    if (pendingCodexAccount) {
      const running = codexLogins.get(codexKey(pendingCodexAccount));
      if (running) void openExternal(running.authUrl);
      return;
    }
    if (!codexBinary(true)) return void getCodex();
    const dir = nextCodexFolder(home, settings.get().codexHomes, process.platform, existsSync);
    try {
      mkdirSync(dir, { recursive: true });
    } catch (err) {
      log.error(`Add ChatGPT account: could not create its folder: ${describeError(err)}`);
      return;
    }
    pendingCodexAccount = dir;
    try {
      const result = await runCodexLogin(codexKey(dir), '[new ChatGPT account]');
      if (result?.success) {
        const key = resolveCodexAccount(dir);
        log.info(`[${codexLogName(key, process.platform)}] New ChatGPT account signed in`);
        openWindow(key);
      } else if (!existsSync(join(dir, CODEX_AUTH_FILE))) {
        rmSync(dir, { recursive: true, force: true });
      }
    } catch (err) {
      log.warn(`Add ChatGPT account failed: ${describeError(err)}`);
    } finally {
      pendingCodexAccount = null;
    }
  }

  /** No Codex on this computer: what it is and where to get it (nothing is installed by the app). */
  async function getCodex(): Promise<void> {
    if (mock) return void log.info('Get Codex: not opened in mock runs');
    const { response } = await dialog.showMessageBox({
      type: 'info',
      title: 'Get Codex',
      message: 'Get Codex to see your ChatGPT limits',
      detail: [
        "Claude Usage reads your ChatGPT plan's limits through Codex, OpenAI's coding agent, which comes with ChatGPT plans — it never signs in by itself.",
        '',
        'Install the Codex app, the Codex command-line tool or the Codex extension for VS Code from OpenAI, then come back here and choose Sign in: ' +
          'ChatGPT opens in your browser.',
        '',
        `These are the same numbers ChatGPT shows at ${CODEX_USAGE_URL.replace('https://', '')}.`,
      ].join('\n'),
      buttons: ['Open the Codex page', 'Cancel'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (response === 0) void openExternal(CODEX_SETUP_URL);
    codexLookup = null; // installed meanwhile? look again
  }

  // --- IPC (only accepted from our own overlay pages; routed to the window that sent it) ------------
  const overlayOf = (event: IpcMainEvent | IpcMainInvokeEvent) =>
    overlays.find((o) => !o.win.isDestroyed() && event.sender === o.win.webContents);

  ipcMain.handle('state:get', (event) => overlayOf(event)?.state() ?? null);
  ipcMain.on('usage:refresh', (event) => overlayOf(event)?.refresh());
  ipcMain.on('view:set-compact', (event, on: unknown) => {
    const overlay = overlayOf(event);
    if (!overlay || typeof on !== 'boolean') return;
    overlay.setCompact(on);
    updateTray();
  });
  ipcMain.on('menu:show', (event) => {
    const overlay = overlayOf(event);
    if (overlay) menuFor(overlay).popup({ window: overlay.win });
  });
  ipcMain.on('window:close', (event) => {
    const overlay = overlayOf(event);
    if (overlay && overlays.length > 1) closeWindow(overlay, 'close button');
  });
  ipcMain.on('claude-code:open', (event) => overlayOf(event)?.openClaudeCode());
  ipcMain.on('claude-code:sign-in', (event) => {
    const overlay = overlayOf(event);
    if (overlay?.provider === 'codex') void codexSignIn(overlay);
    else if (overlay) void signIn(overlay);
  });
  ipcMain.on('codex:get', (event) => {
    if (overlayOf(event)) void getCodex();
  });
  // A Claude card's "Show ChatGPT usage" (D101): that window shows Codex's ChatGPT account instead.
  ipcMain.on('codex:show', (event) => {
    const overlay = overlayOf(event);
    if (overlay?.provider !== 'claude') return;
    log.info(`[${overlay.logName}] Show ChatGPT usage (card)`);
    switchToAccount(overlay, CODEX_DEFAULT_KEY);
  });
  ipcMain.on('claude-code:install', (event) => {
    const overlay = overlayOf(event);
    if (overlay) void installFor(overlay);
  });
  ipcMain.on('page:visibility', (event, hidden: unknown) => {
    const overlay = overlayOf(event);
    if (overlay && typeof hidden === 'boolean') overlay.pageVisibility(hidden);
  });
  ipcMain.on('window:resize', (event, width: unknown, height: unknown) => {
    const overlay = overlayOf(event);
    if (overlay && typeof width === 'number' && typeof height === 'number') overlay.resized(width, height);
  });

  // --- Displays, helper processes, power ----------------------------------------------------------
  // One log line per burst: a monitor change fires 'display-metrics-changed' several times in a row.
  let displaysLogTimer: NodeJS.Timeout | null = null;
  const onDisplaysChanged = (what: string) => () => {
    if (displaysLogTimer) clearTimeout(displaysLogTimer);
    displaysLogTimer = setTimeout(() => log.info(`Displays changed (${what}): ${screen.getAllDisplays().length} display(s)`), 1000);
    for (const overlay of overlays) overlay.ensureOnScreen();
    updateTray();
  };
  screen.on('display-added', onDisplaysChanged('added'));
  screen.on('display-removed', onDisplaysChanged('removed'));
  screen.on('display-metrics-changed', onDisplaysChanged('metrics'));

  // A helper process died. Chromium starts a new GPU process itself, but a transparent window can
  // stay blank afterwards: rebuild the overlay windows. Other helpers are only logged.
  app.on('child-process-gone', (_event, details) => {
    if (quitting || isCleanExit(details)) return;
    log.warn(describeProcessGone(details.type, details));
    if (details.type !== 'GPU') return;
    if (!rebuildBudget.take()) {
      log.error('The GPU process keeps dying; not rebuilding the overlay windows again');
      return;
    }
    setTimeout(() => {
      for (const overlay of overlays) overlay.recreateWindow('the GPU process died');
    }, 1000);
  });

  /** Starts the app again and quits; a downloaded update is installed on the way (it restarts too). */
  function relaunchApp(): void {
    if (updater.menuItem.action === 'install') {
      updater.install();
      return;
    }
    app.relaunch(relaunchOptions(process.env, process.platform));
    app.quit();
  }

  // Claude Desktop rewrites its history about every 15 min; pick new samples up right away.
  const stopWatchingDesktop = cli.mock
    ? () => {}
    : watchDesktopHistory(desktopDirs, () => {
        for (const overlay of overlays) overlay.service.desktopHistoryChanged();
      });

  // Timers are unreliable across sleep; refresh once the network is likely back.
  const refreshSoon = () =>
    setTimeout(() => {
      for (const overlay of overlays) overlay.refresh();
    }, 5000);
  powerMonitor.on('resume', refreshSoon);
  powerMonitor.on('unlock-screen', refreshSoon);
  powerMonitor.on('lock-screen', () => {
    screenLocked = true;
    log.info('Screen locked');
  });
  powerMonitor.on('unlock-screen', () => {
    screenLocked = false;
    log.info('Screen unlocked');
  });

  // Started again (e.g. from an account's own .bat with --claude-config-dir): that account's window,
  // or the main window switches to it; then everything shows.
  app.on('second-instance', (_event, argv, workingDirectory) => {
    const dir = folderFromArgs(argv, workingDirectory);
    const codexDir = codexHomeFromArgs(argv, workingDirectory);
    const main = overlays[0];
    if (dir !== undefined && main) switchAccount(main, dir);
    if (codexDir !== undefined && main) switchToAccount(main, resolveCodexAccount(codexDir));
    revealAll();
  });
  app.on('window-all-closed', () => {
    // Keep running in the tray.
  });
  app.on('before-quit', () => {
    quitting = true;
    log.info('Quitting');
    if (pendingAccount) {
      // A new account's sign-in still open: keep the account if it got signed in, else its folder goes.
      clearInterval(pendingAccount.timer);
      const { dir } = pendingAccount;
      pendingAccount = null;
      if (signedInThere(dir)) resolveAccount(dir);
      else removeUnusedFolder(dir);
    }
    stopWatchingDesktop();
    for (const login of codexLogins.values()) login.cancel(); // Codex's sign-in waits no longer
    picker.close();
    for (const overlay of overlays) {
      overlay.syncDesktop(); // moved in Task View meanwhile: it comes back there
      overlay.stop();
    }
    desktops.dispose();
    updater.stop();
    settings.flush();
    for (const icon of trays.values()) icon.destroy();
  });
  app.on('will-quit', () => unregisterShortcuts());

  // Screenshot runs: every window is captured once the first one has been shown.
  let captureStarted = false;
  function captureOnce(file: string): void {
    if (captureStarted) return;
    captureStarted = true;
    void captureAndQuit(() => overlays.map((o) => o.win), file);
  }

  // ChatGPT must not hide in the menu (D101): with Codex signed in and no ChatGPT window ever open,
  // the app starts with one, once — first run and the first start after an update alike.
  if (!cli.mock) {
    const { windows, chatGptShown } = settings.get();
    const start = chatGptAtStart({
      windows: windows.map((w) => w.account),
      chatGptShown,
      codexSignedIn: codexSignedIn(),
      claudeSetUp: claudeBinary() !== null || existsSync(defaultLocation.accountFile) || existsSync(join(defaultLocation.dir, '.credentials.json')),
    });
    if (start === 'main') {
      settings.update({ windows: windows.map((w, i) => (i === 0 ? { ...w, account: CODEX_DEFAULT_KEY } : w)) });
      log.info('Codex is signed in to ChatGPT and Claude Code is not set up: the main window shows ChatGPT');
    } else if (start === 'add') {
      settings.update({ windows: [...windows, { ...DEFAULT_WINDOW, account: CODEX_DEFAULT_KEY }] });
      log.info('Codex is signed in to ChatGPT: a ChatGPT window opens next to the Claude ones (once)');
    }
  }
  for (const { account } of settings.get().windows) addOverlay(account, true);
  updateTray();
  updater.start();
  void readAccounts();
}

async function showAbout(): Promise<void> {
  await dialog.showMessageBox({
    type: 'none',
    title: 'About Claude Usage',
    message: `Claude Usage ${app.getVersion()}`,
    detail: [
      'Always-on-top overlay for your Claude and ChatGPT plan usage limits.',
      `Electron ${process.versions.electron} · Chromium ${process.versions.chrome} · Node ${process.versions.node}`,
      '',
      'License: MIT. Not affiliated with Anthropic or OpenAI.',
    ].join('\n'),
    icon: nativeImage.createFromPath(APP_ICON_PATH).resize({ width: 64, height: 64, quality: 'best' }),
    buttons: ['OK'],
  });
}

/** Saves every window to a PNG: the first to `file`, the others to `<file>-2.png`, `<file>-3.png` … */
async function captureAndQuit(windows: () => BrowserWindow[], file: string): Promise<void> {
  await new Promise((r) => setTimeout(r, 1500)); // let data arrive and animations settle
  for (const [i, win] of windows().entries()) {
    const target = i === 0 ? file : file.replace(/(\.png)?$/i, `-${i + 1}.png`);
    try {
      const image = await win.webContents.capturePage();
      await writeFile(target, image.toPNG());
      console.log(`Screenshot saved to ${target}`);
    } catch (err) {
      console.error('Screenshot failed:', err);
    }
  }
  app.exit(0);
}
