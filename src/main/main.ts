// Entry point of the Electron main process: wires settings, the overlay windows (one per account the
// user opened, overlay.ts), the tray icon and its card, the menu and IPC together.
//
// Dev flags:
//   --mock[=scenario]      fake data (scenarios in mock.ts), separate userData directory
//   --screenshot=<file>    render, save a PNG of the overlay to <file> (more windows: <file>-2.png …), then quit
//   --tray-card            with --screenshot: save the tray card (D108) instead of the overlay windows
//   --compact / --expanded override the view mode for this run
//   --theme=<system|dark|light>, --scale=<0.9|1|1.15|1.3|1.5> override theme and size (screenshots)
//   --group=<vertical|horizontal>  mock runs: every company's windows packed into a group (Phase 14)
//   --group-shot=<work|personal|single|create|rename|invalid>  one custom-groups screenshot
//   --keep-occlusion       Windows: leave Chromium's window occlusion tracker on (to test the
//                          blank-overlay watchdog, D60)
// User options:
//   --claude-config-dir=<folder>  show that Claude Code account (config folder): its own window if it
//                          has one, else the window without an account — or the main window —
//                          switches to it; a running copy does the same (claude-accounts.ts)
//   --codex-home=<folder>  the same for a ChatGPT account (a Codex folder, CODEX_HOME; Phase 12)
// Claude Code's and Codex's own folders (~/.claude, ~/.codex) are never an account (D104).
import {
  app,
  BrowserWindow,
  clipboard,
  dialog,
  ipcMain,
  nativeImage,
  nativeTheme,
  net,
  powerMonitor,
  screen,
  shell,
  type Display,
  type IpcMainEvent,
  type IpcMainInvokeEvent,
  type Menu,
} from 'electron';
import type { ChildProcess } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { claudeCodeAction, codexAction, type ClaudeCodeAction } from '../shared/format';
import type { AccountInfo, GroupLayout } from '../shared/types';
import {
  CODEX_AUTH_FILE,
  CODEX_SETUP_URL,
  CODEX_USAGE_URL,
  chooseCodexFolder,
  codexDirOf,
  codexHomeArg,
  codexKey,
  codexLogName,
  codexMenuEntries,
  codexShortLabel,
  codexStateKey,
  findCodexBinary,
  isCodexKey,
  isCodexOwnFolder,
  nextCodexFolder,
} from './codex-accounts';
import { codexEnv, isCodexAccountCheckError, isLoginServerError, readCodexUsage, startCodexLogin, type CodexLogin } from './codex-app-server';
import { CODEX_LOGIN_PORT, probePort, runFreePort } from './codex-port';
import { CodexLogsSource, CodexSource, readCodexLogLimits } from './codex-source';
import {
  accountLogName,
  accountMenuEntries,
  accountShortLabel,
  accountStateKey,
  chooseFolder,
  claudeCodeLocation,
  configDirArg,
  isClaudeCodeOwnFolder,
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
import { CredentialsNotFoundError, accountInfo, parseClaudeCodeAccount, readClaudeCodeAccount, readCredentials, type ClaudeCodeAccount } from './credentials';
import { DesktopSource, desktopDataDirs, readDesktopHistory, watchDesktopHistory } from './desktop-source';
import { AttemptBudget, describeProcessGone, isCleanExit, relaunchOptions } from './recovery-core';
import { RotatingLog, describeError } from './log';
import { createLoginItem } from './login-item';
import { reconcileLoginItem } from './login-item-core';
import { GROUP_LAYOUTS, GROUP_MIN_WINDOWS, GROUP_PROVIDERS, groupsOf } from './group-core';
import { GroupEditor } from './group-editor';
import { groupPatch, validAction, type GroupAction } from './group-management';
import { Groups } from './groups';
import { buildCustomMenu, buildGroupMenu, buildMenu, type MenuActions } from './menu';
import { MOCK_SCENARIOS, createMockSource, isMockScenario, type MockScenario, type MockSetup } from './mock';
import { Notifier } from './notifications';
import { Overlay, type OverlayHost, type OverlaySetup } from './overlay';
import { DEFAULT_WINDOW, SCALE_OPTIONS, SettingsStore, THEMES, type ThemeSetting } from './settings';
import { registerShortcuts, unregisterShortcuts } from './shortcuts';
import { shortcutLabel, type ShortcutsStatus } from './shortcuts-core';
import { loadSnapshot } from './snapshot-cache';
import { TrayController } from './tray';
import { TrayCard } from './tray-card';
import { trayCardState, trayTooltip } from './tray-card-core';
import { updateMode, type UpdateMenuItem } from './update-core';
import { Updater } from './updater';
import { fetchUsageJson } from './usage-api';
import { ClaudeCodeSource } from './usage-source';
import { VirtualDesktops } from './virtual-desktops';
import { DesktopPicker } from './desktop-picker';
import { desktopMenuEntries, desktopMenuTitle, desktopPickerState, menuText, pickDesktop, type DesktopSet } from './virtual-desktops-core';
import { APP_ICON_PATH } from './window';

interface CliOptions {
  mock: MockScenario | null;
  screenshot: string | null;
  compact: boolean | null;
  theme: ThemeSetting | null;
  scale: number | null;
  keepOcclusion: boolean;
  /** Screenshot runs: capture the tray card (D108) instead of the overlay windows. */
  trayCard: boolean;
  /** Mock runs: every company's windows packed into a group (Phase 14). */
  group: GroupLayout | null;
  groupShot: typeof GROUP_SHOTS[number] | null;
}

const GROUP_SHOTS = ['work', 'personal', 'single', 'create', 'rename', 'invalid'] as const;

function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    mock: null, screenshot: null, compact: null, theme: null, scale: null, keepOcclusion: false, trayCard: false, group: null, groupShot: null,
  };
  for (const arg of argv) {
    if (arg === '--mock') options.mock = 'normal';
    else if (arg.startsWith('--group=')) options.group = GROUP_LAYOUTS.find((layout) => layout === arg.slice('--group='.length)) ?? null;
    else if (arg.startsWith('--group-shot=')) options.groupShot = GROUP_SHOTS.find((shot) => shot === arg.slice('--group-shot='.length)) ?? null;
    else if (arg === '--keep-occlusion') options.keepOcclusion = true;
    else if (arg === '--tray-card') options.trayCard = true;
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
  const namedFrame = (options.mock?.startsWith('custom-drag') || options.mock === 'custom-controls' ||
    options.mock === 'custom-folded') && (options.groupShot === 'work' || options.groupShot === 'personal');
  if ((!namedFrame && options.mock !== 'custom-groups') || !options.screenshot || options.trayCard) options.groupShot = null;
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

/** Menu items that act on the window whose menu it is, or on all windows (menuFor below). */
type WindowAction =
  | 'manageGroup'
  | 'closeWindow'
  | 'refresh'
  | 'setCompact'
  | 'setClaudeCodeDir'
  | 'addClaudeCodeDir'
  | 'addAccountBySignIn'
  | 'setCodexAccount'
  | 'addCodexHome'
  | 'addCodexAccountBySignIn'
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
  // Custom fixtures always start clean and must leave ordinary mocks untouched.
  const settings = cli.mock?.startsWith('custom-')
    ? new SettingsStore(null)
    : new SettingsStore(join(userData, 'settings.json'), !cli.screenshot);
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

  // Several accounts (Phases 6, 12): Claude Code config folders and Codex folders, made by the app's
  // own sign-in (Add account) or added from the menu or with --claude-config-dir / --codex-home. Each
  // open window shows one of them (Phase 7), or none yet. Claude Code's and Codex's own sign-in on the
  // computer (~/.claude, ~/.codex) is never shown (D104).
  const home = homedir();
  // Every Claude Code and Codex the app runs gets its account's folder explicitly; an inherited
  // CLAUDE_CONFIG_DIR or CODEX_HOME (an account's launch script sets it for its own editor) must never
  // reach one of them in its place.
  delete process.env.CLAUDE_CONFIG_DIR;
  delete process.env.CODEX_HOME;
  const startDir = folderFromArgs(process.argv.slice(1), process.cwd());
  const startCodexHome = codexHomeFromArgs(process.argv.slice(1), process.cwd());
  /** Where a Claude account's sign-in lives; null for a ChatGPT account and for a window without one. */
  const locationOf = (dir: string | null): ClaudeCodeLocation | null =>
    dir === null || isCodexKey(dir) ? null : claudeCodeLocation(dir, process.platform);
  const accountStateDir = (dir: string) =>
    join(userData, 'accounts', isCodexKey(dir) ? codexStateKey(dir, process.platform) : accountStateKey(dir, process.platform));
  /**
   * An account's own files in `userData/accounts/<key>/`: cached snapshot, pace history, notification
   * records. Mock runs and a window without an account keep them in memory only.
   */
  const accountFile = (dir: string | null, name: string): string | null => (cli.mock || dir === null ? null : join(accountStateDir(dir), name));
  /**
   * Every account as far as it is known: Claude accounts as their `.claude.json` says, ChatGPT accounts
   * as Codex last said (their cached snapshot): menu and card.
   */
  const accounts = new Map<string, ClaudeCodeAccount | null>();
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
    mock = createMockSource(cli.mock, settings.get().scale);
    // Scenarios decide the accounts and windows too, so folders picked in an earlier mock run don't
    // carry over (a window keeps its position when its account comes back).
    const extra = mock.extraWindows.map((w) => w.folder);
    const folders = [...(mock.folder ? [mock.folder] : []), ...extra];
    const before = settings.get().windows;
    settings.update({
      source: mock.mode,
      codexSource: mock.codexMode,
      locked: mock.locked,
      // Ordinary mocks opt into Auto with --group. The custom fixture supplies its own arrangement.
      groupMode: mock.customGroups ? 'custom' : 'auto',
      customGroups: mock.customGroups ?? [],
      groups: groupsOf(cli.group),
      claudeCodeDirs: folders.filter((folder) => !isCodexKey(folder.dir)).map((folder) => folder.dir),
      codexHomes: folders.flatMap((folder) => {
        const dir = isCodexKey(folder.dir) ? codexDirOf(folder.dir) : null;
        return dir === null ? [] : [dir];
      }),
      windows: [mock.folder?.dir ?? null, ...extra.map((folder) => folder.dir)].map((account) => ({
        ...DEFAULT_WINDOW,
        ...before.find((w) => w.account === account),
        ...(account && mock?.compactAccounts?.includes(account) ? { compact: true } : {}),
        ...(account === mock?.free?.account ? { position: mock.free.position } : {}),
        account,
      })),
    });
    if (cli.groupShot === 'single') {
      const [work, personal] = settings.get().customGroups;
      if (work && personal) settings.update({ customGroups: [
        { ...work, name: 'پروژه‌های کاری و همکاری با تیم طراحی و توسعهٔ نرم‌افزار', order: work.order.slice(0, 1) },
        { ...personal, order: [] },
      ] });
    }
    for (const folder of folders) accounts.set(folder.dir, folder.account);
    if (mock.updateReady) mockUpdate = { label: 'Restart to update to v9.9.9', enabled: true, action: null, prominent: true };
  }
  const compact = cli.compact;
  if (compact !== null) settings.update({ windows: settings.get().windows.map((w) => ({ ...w, compact })) });
  // --claude-config-dir / --codex-home at start: that account's window, else the window without an
  // account — or the main window — shows it (as in Phase 6).
  for (const account of [
    startDir === undefined ? undefined : resolveAccount(startDir),
    startCodexHome === undefined ? undefined : resolveCodexAccount(startCodexHome),
  ]) {
    if (account === undefined) continue;
    const { windows } = settings.get();
    if (windows.some((w) => w.account === account)) continue;
    const into = Math.max(0, windows.findIndex((w) => w.account === null));
    settings.update({ windows: windows.map((w, i) => (i === into ? { ...w, account } : w)) });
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
    codexHomeOf: codexDirOf,
    codexInstalled: () => codexBinary() !== null,
    accountFile,
    accountInfo: (account) => accountInfo(account === null ? null : (accounts.get(account) ?? null)),
    notificationLabel: (account) => (overlays.length > 1 ? shortLabel(account) : null),
    otherBounds: (overlay) => [
      ...overlays.filter((o) => o !== overlay && !o.win.isDestroyed()).map((o) => o.win.getBounds()),
      ...groups.windows().map((win) => win.getBounds()), // a group's frame is a little wider than its windows
    ],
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
    fittedFirstTime: () => {
      updateTray();
      if (cli.screenshot && overlays.every((o) => o.fitted)) captureOnce(cli.screenshot);
    },
    desktopChanged: (overlay, set) => groups.adoptDesktop(overlay, set),
    fitted: (overlay) => groups.fitted(overlay),
    dragContext: (overlay) => groups.dragContext(overlay),
    dropped: (overlay) => groups.dropped(overlay),
    blankAfterRebuild: () => {
      if (!relaunchBudget.take()) {
        log.error('Still blank after a rebuild; not restarting again within 30 min (menu → Restart Claude Usage)');
        return;
      }
      log.warn('Restarting the app');
      relaunchApp();
    },
  };

  const editor = new GroupEditor(settings, broadcast, Boolean(cli.screenshot));
  let modeRevision = 0;

  // Native menu callbacks can outlive their window, account, mode or target definition.
  function manageGroup(action: GroupAction, current: () => boolean): void {
    if (quitting || !current()) return;
    const state = settings.get();
    if (action.kind === 'create' || action.kind === 'rename') {
      if (validAction(state, action)) editor.open(action, current);
      return;
    }
    const patch = groupPatch(state, action);
    if (!patch) return;
    if (action.kind === 'mode') modeRevision++;
    settings.update(patch);
    if (action.kind === 'presentation') {
      if (action.key === 'opacity') groups.holdHover(action.id);
      if (action.key === 'hidden' && !action.value) {
        for (const o of overlays) if (o.customGroup?.id === action.id) o.requested = true;
      }
    }
    broadcast();
    if (action.kind === 'move' && action.destination === null && action.card.source) {
      groups.clearReleasedSlot(action.card.account, action.card.source);
    }
  }

  const groups = new Groups({
    settings,
    log,
    screenshot: Boolean(cli.screenshot),
    desktops,
    overlays: () => overlays,
    frameRemoved: () => editor.refresh(),
    broadcast,
    showMenu: (frame, win, current) => {
      const state = settings.get();
      if (frame.mode === 'auto') {
        const group = state.groups[frame.provider];
        if (group.on) buildGroupMenu(group.layout, (next) => {
          if (current()) actions.setGroup(frame.provider, next);
        }).popup({ window: win });
      } else {
        const group = state.customGroups.find((g) => g.id === frame.id);
        if (group) buildCustomMenu(group, (action) => manageGroup(action, current)).popup({ window: win });
      }
    },
    isQuitting: () => quitting,
  });

  /** The sources and starting data of a window's account (mock runs: the scenario's). */
  function setupFor(account: string | null, show: boolean): OverlaySetup {
    if (mock) {
      const scenario = mock;
      const windowFor = (key: string | null) => scenario.extraWindows.find((w) => w.folder.dir === key) ?? scenario;
      const initial = windowFor(account);
      return {
        account, show, initialSnapshot: initial.initialSnapshot ?? null, initialHistory: initial.history,
        // A mock window can switch accounts (and providers) just like a real one.
        sources: (overlay) => ({
          get 'claude-code'() { return windowFor(overlay.account).sources['claude-code']; },
          get 'claude-desktop'() { return windowFor(overlay.account).sources['claude-desktop']; },
          get codex() { return windowFor(overlay.account).sources.codex; },
          get 'codex-logs'() { return windowFor(overlay.account).sources['codex-logs']; },
        }),
      };
    }
    const cache = accountFile(account, 'last-usage.json');
    return {
      account,
      show,
      // Claude's two sources and Codex's two: the window's account decides which ones it asks (a
      // window without an account asks none).
      sources: (overlay) => ({
        'claude-code': new ClaudeCodeSource({
          readCredentials: () => (overlay.location ? readCredentials(overlay.location) : Promise.reject(new CredentialsNotFoundError('no account'))),
          fetchUsage: (token) => fetchUsageJson(token, userAgent, log.write),
          readAccount: async () => (overlay.location ? readClaudeCodeAccount(overlay.location) : null),
          now: Date.now,
        }),
        // Claude Desktop's samples only count for an account of the same org (D51): Desktop's own
        // sign-in is never an account of the app (D104).
        'claude-desktop': new DesktopSource({
          readHistory: () => readDesktopHistory(desktopDirs),
          claudeCodeAccount: async () => (overlay.location ? readClaudeCodeAccount(overlay.location) : null),
          orgMatch: () => 'strict',
          now: Date.now,
        }),
        codex: new CodexSource({
          findCodex: () => codexBinary(),
          read: (bin) => readCodex(overlay, bin),
          now: Date.now,
        }),
        'codex-logs': new CodexLogsSource({
          readLatest: async () => (overlay.codexHome ? readCodexLogLimits(overlay.codexHome) : null),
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
  /** The environment of a hidden Codex for an account key: its own CODEX_HOME, never Codex's ~/.codex (D104). */
  function codexEnvFor(key: string): NodeJS.ProcessEnv {
    const dir = codexDirOf(key);
    if (dir === null) throw new Error('This ChatGPT account has no Codex folder.');
    return codexEnv(process.env, dir);
  }
  const codexVersions = new Set<string>();

  async function readCodex(overlay: Overlay, bin: string) {
    const key = overlay.account;
    if (!isCodexKey(key) || codexDirOf(key) === null) throw new Error('This window has no ChatGPT account.');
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
      log.info(on ? 'Locked (click-through)' : 'Unlocked');
      if (settings.get().groupMode !== 'custom') showAll();
      broadcast();
    },
    setGroup: (provider, layout) => {
      if (settings.get().groupMode !== 'auto') return;
      const current = settings.get().groups;
      const before = current[provider];
      if ((before.on ? before.layout : null) === layout) return;
      // A group turned on goes around its first window, where that one is; another layout keeps the
      // frame's place; ungrouping leaves every window where it is.
      const next = layout === null ? { ...before, on: false, position: null } : { ...before, on: true, layout, position: before.on ? before.position : null };
      settings.update({ groups: { ...current, [provider]: next } });
      log.info(`Group ${provider === 'codex' ? 'ChatGPT' : 'Claude'} windows → ${layout ?? 'off'}`);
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
      groups.holdHover();
      for (const overlay of overlays) if (!overlay.customGroup) overlay.holdHover(); // the menu opens over the overlay: show the new value right away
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
    // Any account can be removed (D104): its window closes — the last window stays, without an
    // account. The folder itself stays on disk (it may be an editor's sign-in too); the app's cached
    // data of it goes.
    removeCodexHome: (dir) => {
      const key = codexKey(dir);
      const shown = overlays.find((o) => o.account === key);
      if (shown && overlays.length > 1) closeWindow(shown, 'folder removed');
      else if (shown) switchToAccount(shown, null);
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
    setAccountWindow: (key, open) => {
      if (open) openWindow(key);
      else {
        const overlay = overlays.find((o) => o.account === key);
        if (overlay) closeWindow(overlay, 'menu');
      }
    },
    removeClaudeCodeDir: (dir) => {
      const shown = overlays.find((o) => o.account === dir);
      if (shown && overlays.length > 1) closeWindow(shown, 'folder removed');
      else if (shown) switchToAccount(shown, null);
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
   * The menu of one window (its ⋯ button, a right-click, or the tray while there is one window) —
   * or, for `null`, the tray menu while several windows are open (one tray icon for the app, D108):
   * then the window items (compact mode, refresh, position) act on all of them, and the account lists
   * open and close windows.
   */
  function menuFor(target: Overlay | null, fromTray = false): Menu {
    const scoped = target ? [target] : overlays;
    groups.syncHeaders();
    for (const overlay of scoped) overlay.syncDesktop(); // the menu shows where a window really is
    const current = settings.get();
    const weekly = new Map<string, { id: string; label: string }>();
    for (const overlay of scoped) {
      for (const meter of overlay.service.snapshot?.meters ?? []) if (meter.group === 'weekly' && !weekly.has(meter.id)) weekly.set(meter.id, meter);
    }
    // In the tray menu every action names its account.
    const named = (label: string, overlay: Overlay) => (target ? label : `${label} — ${shortLabel(overlay.account)}`);
    const claudeActionLabel = { open: 'Open Claude Code', 'sign-in': 'Sign in to Claude Code…', install: 'Install Claude Code…' } as const;
    const claudeCodeActions = scoped.flatMap((o) => {
      // A window without an account offers both sign-ins instead (D104).
      if (o.provider !== 'claude' || o.account === null) return [];
      const { status, claudeCode } = o.state();
      const action = claudeCodeAction(status, claudeCode);
      if (!action) return [];
      const items: Array<{ dir: string | null; action: ClaudeCodeAction; label: string }> = [
        { dir: o.account, action, label: named(claudeActionLabel[action], o) },
      ];
      // An expired sign-in: the card offers only *Sign in* (D106); *Open Claude Code* stays here for
      // those who want Claude Code to try renewing it in front of them (D34).
      if (action === 'sign-in' && status.kind === 'token-expired' && status.reason !== 'sign-in-ended' && !claudeCode.signInEnded) {
        items.push({ dir: o.account, action: 'open', label: named(claudeActionLabel.open, o) });
      }
      return items;
    });
    const codexActions = scoped.flatMap((o) => {
      if (o.provider !== 'codex' || o.account === null) return [];
      const { status, codex } = o.state();
      const action = codexAction(status, codex);
      if (!action) return [];
      return [{ key: o.account, action, label: named(action === 'sign-in' ? 'Sign in to ChatGPT…' : 'Get Codex…', o) }];
    });
    // Windows has the desktop picker (Phase 11); macOS / Linux X11 two radio items: in a window's menu
    // its own, in the tray menu with several windows a submenu per window.
    const desktopSupport = desktops.support;
    const desktopEntries = (o: Overlay) => desktopMenuEntries({ support: desktopSupport, platform: process.platform, desktops: [], selected: o.view.desktops });
    const perWindow = scoped.length > 1 && desktopSupport === 'this-only';
    const desktopGroups = perWindow
      ? scoped.map((o) => ({ label: menuText(shortLabel(o.account), process.platform), entries: desktopEntries(o) }))
      : scoped.slice(0, 1).map((o) => ({ label: null, entries: desktopEntries(o) }));
    const selected = target ? target.account : undefined;
    const window = target?.win;
    const revision = modeRevision;
    const currentMenu = () => !quitting && revision === modeRevision && (fromTray || (
      target !== null && overlays.includes(target) && target.win === window && !window.isDestroyed() && target.account === selected && target.interactive
    ));
    return buildMenu(
      current,
      {
        windowVisible: groups.visibleHere().length > 0,
        windowCount: overlays.length,
        scope: target ? 'window' : 'all',
        compact: scoped.every((o) => o.view.compact),
        loginItemAvailable: loginItem.available,
        weeklyMeters: [...weekly.values()],
        accounts: accountMenuEntries({
          dirs: current.claudeCodeDirs,
          selected: selected ?? null,
          windows: overlays.map((o) => o.account),
          emailOf: (dir) => accounts.get(dir)?.email ?? null,
          showEmail: current.showAccount,
          home,
          platform: process.platform,
        }),
        claudeCodeActions,
        renewStopped: current.renewStopped.map((stop) => shortLabel(stop.account)),
        codexAccounts: codexMenuEntries({
          homes: current.codexHomes,
          selected: selected ?? null,
          windows: overlays.map((o) => o.account),
          emailOf: (key) => accounts.get(key)?.email ?? null,
          showEmail: current.showAccount,
          home,
          platform: process.platform,
        }),
        codexActions,
        noAccount: scoped.some((o) => o.account === null),
        providers: { claude: scoped.some((o) => o.provider === 'claude'), codex: scoped.some((o) => o.provider === 'codex') },
        shortcuts,
        notificationsSupported: notices.supported,
        update: mockUpdate ?? updater.menuItem,
        desktops: { title: desktopMenuTitle(process.platform), picker: desktopSupport === 'list', groups: desktopGroups },
        grouping: {
          tray: fromTray, account: selected ?? null,
          suppressed: new Set(overlays.flatMap((o) => !o.requested && o.account ? [o.account] : [])),
        },
        groups: current.groupMode !== 'auto' ? [] : GROUP_PROVIDERS.filter(
          (provider) => overlays.filter((o) => !o.win.isDestroyed() && o.account !== null && o.provider === provider).length >= GROUP_MIN_WINDOWS,
        ).map((provider) => ({
          provider,
          name: provider === 'codex' ? 'ChatGPT' : 'Claude',
          layout: current.groups[provider].on ? current.groups[provider].layout : null,
        })),
      },
      {
        ...actions,
        manageGroup: (action) => manageGroup(action, currentMenu),
        setGroup: (provider, layout) => {
          if (currentMenu()) actions.setGroup(provider, layout);
        },
        closeWindow: () => {
          if (target) closeWindow(target, 'menu');
        },
        refresh: () => scoped.forEach((o) => o.refresh()),
        setCompact: (on) => {
          for (const overlay of scoped) overlay.setCompact(on);
          updateTray();
        },
        setClaudeCodeDir: (dir) => {
          if (target) switchAccount(target, dir);
        },
        addClaudeCodeDir: () => void addClaudeCodeDir(target),
        addAccountBySignIn: () => void addAccountBySignIn(target),
        setCodexAccount: (key) => {
          if (target) switchToAccount(target, key);
        },
        addCodexHome: () => void addCodexHome(target),
        addCodexAccountBySignIn: () => void addCodexAccountBySignIn(target),
        moveToDisplay: (displayId) => {
          const display = screen.getAllDisplays().find((d) => d.id === displayId);
          if (display) groups.moveToDisplay(display, target);
          showAll();
        },
        resetPosition: () => {
          groups.moveToDisplay(screen.getPrimaryDisplay(), target);
          showAll();
        },
        setDesktops: (group, set) => {
          const overlay = scoped[group];
          if (overlay) setDesktops(overlay, set);
        },
        openDesktopPicker: () => picker.open(target ? windowKey(target) : null),
      },
    );
  }

  /** The tray menu: the window's own while there is one, else the menu of all windows (D108). */
  const trayMenu = () => menuFor(overlays.length === 1 ? (overlays[0] ?? null) : null, true);

  /** An account in the tray card: e-mail, or the folder while *Show account* is off (screen sharing). */
  function cardName(account: string | null): string | null {
    if (account === null) return null;
    const email = overlays.find((o) => o.account === account)?.service.snapshot?.account?.email ?? accounts.get(account)?.email ?? null;
    const dir = isCodexKey(account) ? codexDirOf(account) : account;
    return accountShortLabel(dir ?? account, email, settings.get().showAccount, home, process.platform);
  }

  /** What the tray card (and Linux's tooltip) shows: every window's account and limits. */
  const cardState = () =>
    trayCardState(
      overlays.map((o) => ({ state: o.state(), name: cardName(o.account) })),
      (mockUpdate ?? updater.menuItem).prominent,
    );

  // The tray card (D108): every account's limits while the cursor is on the tray icon.
  const trayCard = new TrayCard({ state: cardState, scale: () => settings.get().scale });

  /**
   * One tray icon for the app (D108): the app icon (the update dot while an update waits, D56). A
   * left click shows or hides all overlays; the cursor on it shows the tray card; moving on it
   * rebuilds the menu, so a right-click shows the desktops as they are now.
   */
  const tray = new TrayController({
    click: () => toggleAll(),
    enter: (icon) => trayCard.hover(icon),
    leave: () => trayCard.leave(),
    dismiss: () => trayCard.hide(),
    move: () => updateTray(),
  });

  function updateTray(): void {
    if (quitting) return;
    groups.sync();
    editor.refresh();
    watchDesktops();
    // A ChatGPT account is known from what Codex says when its window polls (no file to read, Phase 12).
    for (const o of overlays) {
      const info = o.provider === 'codex' ? o.service.snapshot?.account : undefined;
      if (info && o.account !== null) accounts.set(o.account, fromAccountInfo(info));
    }
    // Linux has no hover events for tray icons: the card's content goes into the tooltip there.
    const tooltip = process.platform === 'linux' ? trayTooltip(cardState(), new Date()) : null;
    tray.update((mockUpdate ?? updater.menuItem).prominent, tooltip, trayMenu());
    trayCard.refresh();
  }
  /** Menu → *Show on desktop* (macOS / Linux) or a checkbox of the desktop picker (Windows): the window goes to its new desktops. */
  function setDesktops(overlay: Overlay, set: DesktopSet): void {
    // A grouped window takes its whole group along (Phase 14).
    overlay.setDesktops(set);
    groups.adoptDesktop(overlay, overlay.view.desktops);
    showAll(); // a hidden window goes straight to its desktops
    updateTray();
  }

  /** A window in the desktop picker: its account's key, '' for the window without an account (Phase 11). */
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
      groups.followDesktop();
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
    const hidden = overlays.filter((o) => !o.requested);
    if (hidden.length === 0) return;
    for (const overlay of hidden) overlay.requested = true;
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
    if (groups.visibleHere().length) return;
    const there = preferred && overlays.includes(preferred) && preferred.isVisible() ? preferred : overlays.find((o) => o.isVisible());
    if (there) there.activate();
    else groups.activateHeader();
  }

  /**
   * Show / hide, all windows together. A window on another virtual desktop counts as hidden, so a
   * click never hides a window the user can't see: with nothing on this desktop it shows them.
   */
  function toggleAll(): void {
    const here = groups.visibleHere();
    if (here.length === 0) {
      revealAll();
      return;
    }
    for (const overlay of here) overlay.requested = false;
    log.info('Overlay hidden');
    updateTray();
  }


  /** Opens a window of its own for an account, next to the others (or shows the one it has). */
  function openWindow(account: string | null): void {
    if (!overlays.some((o) => o.account === account)) {
      settings.update({ windows: [...settings.get().windows, { ...DEFAULT_WINDOW, account }] });
      const overlay = addOverlay(account, true);
      overlay.start();
      log.info(`[${overlay.logName}] Overlay window opened`);
      broadcast(); // the others get their close button
    }
    showAll();
  }

  /** Closes one account's window for good (× button, menu, Alt+F4) — the last one is only hidden. */
  function closeWindow(overlay: Overlay, how: string): void {
    if (!overlays.includes(overlay)) return;
    if (overlays.length <= 1) {
      overlay.requested = false;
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
  /** --claude-config-dir from a command line: an existing folder that may be an account, else undefined. */
  function folderFromArgs(argv: readonly string[], cwd: string): string | undefined {
    const dir = configDirArg(argv, cwd, process.platform);
    if (dir === undefined) return undefined;
    if (!existsSync(dir)) {
      log.warn('--claude-config-dir: that folder does not exist; ignored');
      return undefined;
    }
    if (isClaudeCodeOwnFolder(dir, home, process.platform)) {
      log.warn("--claude-config-dir: Claude Code's own folder is never an account of Claude Usage (D104); ignored");
      return undefined;
    }
    return dir;
  }

  /** The account a folder stands for; a new folder is added to the list. */
  function resolveAccount(dir: string): string {
    const { claudeCodeDirs, account } = chooseFolder(settings.get().claudeCodeDirs, dir, process.platform);
    settings.update({ claudeCodeDirs });
    return account;
  }

  /**
   * Shows another Claude account (a config folder) in `overlay`, adding the folder when it is new.
   * An account that has a window of its own is shown there instead.
   */
  function switchAccount(overlay: Overlay, dir: string): void {
    switchToAccount(overlay, resolveAccount(dir));
  }

  /**
   * Shows an account (its key: a Claude Code folder or a ChatGPT account `codex:…`; null: none) in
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

  /**
   * A new account (Add account, a card's sign-in, D104) shows in the window without an account — the
   * one it was asked from first — and otherwise gets a window of its own.
   */
  function showNewAccount(account: string, asked: Overlay | null): void {
    const empty = asked && overlays.includes(asked) && asked.account === null ? asked : overlays.find((o) => o.account === null);
    if (empty) {
      switchToAccount(empty, account);
      showAll();
    } else {
      openWindow(account);
    }
  }

  /** --codex-home from a command line: an existing folder that may be an account, else undefined (Phase 12). */
  function codexHomeFromArgs(argv: readonly string[], cwd: string): string | undefined {
    const dir = codexHomeArg(argv, cwd, process.platform);
    if (dir === undefined) return undefined;
    if (!existsSync(dir)) {
      log.warn('--codex-home: that folder does not exist; ignored');
      return undefined;
    }
    if (isCodexOwnFolder(dir, home, process.platform)) {
      log.warn("--codex-home: Codex's own folder is never an account of Claude Usage (D104); ignored");
      return undefined;
    }
    return dir;
  }

  /** The ChatGPT account a Codex folder stands for (its key); a new folder is added to the list. */
  function resolveCodexAccount(dir: string): string {
    const { codexHomes, key } = chooseCodexFolder(settings.get().codexHomes, dir, process.platform);
    settings.update({ codexHomes });
    return key;
  }

  /**
   * Claude Code's or Codex's own folder picked in *Add folder…*: the app keeps accounts of its own and
   * never shows the computer's own sign-in (D104) — say so and point to *Add account (sign in)…*.
   */
  async function ownFolderRefused(product: 'Claude Code' | 'Codex', dir: string): Promise<void> {
    await dialog.showMessageBox({
      type: 'info',
      title: 'Claude Usage',
      message: `This is ${product}'s own folder`,
      detail:
        `${dir} holds the sign-in that ${product} itself uses on this computer${product === 'Codex' ? ' — its app, command line and editors' : ' — VS Code and your terminals'}. ` +
        'Claude Usage keeps every account in a folder of its own and never shows that sign-in.\n\n' +
        `To see this account, use ${product === 'Codex' ? 'ChatGPT account' : 'Claude Code account'} → Add account (sign in)… and sign in to it there.`,
      buttons: ['OK'],
      noLink: true,
    });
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
    if (isCodexOwnFolder(dir, home, process.platform)) return ownFolderRefused('Codex', dir);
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
    // A window of its own, like every new account (D107): the window it was asked from keeps its account.
    showNewAccount(resolveCodexAccount(dir), target);
    void readAccounts();
  }

  /**
   * Menu → Add folder…: a folder picker, with a warning when the folder has no Claude Code files.
   * The account gets a window of its own (or the window without an account, D107).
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
    if (isClaudeCodeOwnFolder(dir, home, process.platform)) return ownFolderRefused('Claude Code', dir);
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
    // A window of its own, like every new account (D107): the window it was asked from keeps its account.
    showNewAccount(resolveAccount(dir), target);
    void readAccounts();
  }

  /**
   * Reads every Claude account's `.claude.json` (no secrets) for the menu and the cards; a ChatGPT
   * account is known from what Codex last said (its window's snapshot, else its cached one). Mock runs: none.
   */
  async function readAccounts(): Promise<void> {
    if (cli.mock) return;
    const dirs = settings.get().claudeCodeDirs;
    const read = await Promise.all(dirs.map((dir) => readClaudeCodeAccount(claudeCodeLocation(dir, process.platform))));
    dirs.forEach((dir, i) => accounts.set(dir, read[i] ?? null));
    for (const key of settings.get().codexHomes.map((dir) => codexKey(dir))) {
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
    const known = account === null ? null : (accounts.get(account)?.email ?? null);
    return accountShortLabel(account, known ?? snapshotEmail, settings.get().showAccount, home, process.platform);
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

  function terminalFacts(configDir: string): TerminalFacts {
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
   * *Sign in* (banner, menu): a terminal runs `claude auth login` for this window's account (its own
   * config folder); Claude Code opens the browser and stores the sign-in where the overlay reads it
   * (watched meanwhile). Without a Claude Code, the Install dialog comes first. A window without an
   * account signs in a new one (D104).
   */
  async function signIn(overlay: Overlay): Promise<void> {
    if (mock) return void log.info('Sign in: not started in mock runs');
    const location = overlay.location;
    if (!location) return addAccountBySignIn(overlay);
    const claude = claudeBinary(true);
    if (!claude) return installFor(overlay);
    const known = await readClaudeCodeAccount(location);
    const plan = planTerminalJob(terminalFacts(location.dir), { kind: 'sign-in', claude, email: known?.email ?? null });
    if (!plan) return noTerminal('claude auth login');
    const terminal = await runLaunchPlan(plan, `[${overlay.logName}] Sign in`, openExternal, log.write);
    overlay.watchSignIn(plan.kind === 'spawn' && plan.waits ? terminal : null);
  }

  /** *Install Claude Code* for a window's account: installer, then its sign-in, watched like *Sign in*. */
  async function installFor(overlay: Overlay): Promise<void> {
    if (mock) return void log.info('Install Claude Code: not started in mock runs');
    if (!overlay.location) return addAccountBySignIn(overlay);
    const terminal = await installClaudeCode(overlay.location.dir, `[${overlay.logName}]`);
    if (terminal !== 'cancelled') overlay.watchSignIn(terminal);
  }

  /**
   * Explains, then (on OK) opens a terminal that runs Anthropic's official installer and signs the
   * installed Claude Code in (for the account's config folder). Nothing is installed without the
   * user's click, and nothing is bundled. Returns the terminal's process when its exit means the
   * window was closed (Windows), null when that can't be told, 'cancelled' otherwise.
   */
  async function installClaudeCode(configDir: string, tag: string): Promise<ChildProcess | null | 'cancelled'> {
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

  /**
   * The new account of *Add account (sign in)…* while its sign-in runs (one at a time), and the
   * window it was asked from.
   */
  let pendingAccount: { dir: string; deadline: number; timer: NodeJS.Timeout; asked: Overlay | null } | null = null;

  /**
   * *Add account (sign in)…* (and *Sign in to Claude* on a card without an account): the app makes a
   * new config folder (nextAccountFolder), Claude Code signs in with it in a terminal, and once it has,
   * the account is added and shows in the window without an account, else in a window of its own
   * (Phase 7, D104). A folder left without a sign-in is removed again.
   */
  async function addAccountBySignIn(asked: Overlay | null): Promise<void> {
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
    const pending = { dir, deadline: Date.now() + NEW_ACCOUNT_WAIT_MS, timer: setInterval(() => checkNewAccount(false), 2000), asked };
    pendingAccount = pending;
    // A card without an account says "finish signing in" meanwhile.
    if (asked?.account === null) asked.setNewAccountSignIn('claude');
    terminal?.on('exit', () => setTimeout(() => checkNewAccount(true), 3000)); // Claude Code may still be writing
  }

  /** The new account signed in → add it and show it; closed / timed out without → remove its folder. */
  function checkNewAccount(terminalClosed: boolean): void {
    const pending = pendingAccount;
    if (!pending) return;
    const signedIn = signedInThere(pending.dir);
    if (!signedIn && !terminalClosed && Date.now() < pending.deadline) return;
    clearInterval(pending.timer);
    pendingAccount = null;
    pending.asked?.setNewAccountSignIn(null);
    if (!signedIn) {
      removeUnusedFolder(pending.dir);
      log.info(`New account: no sign-in (${terminalClosed ? 'its terminal was closed' : 'nothing after 15 min'}); its folder was removed again`);
      return;
    }
    const account = resolveAccount(pending.dir);
    log.info(`[${accountLogName(account, process.platform)}] New account signed in`);
    showNewAccount(account, pending.asked);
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
      // The `renew-offline` scenario: Anthropic can't be reached (D111).
      if (mock.claudeCode.unreachable) return { kind: 'unreachable', detail: 'mock' };
      if (!mock.claudeCode.renewing) return null;
      started();
      return new Promise<never>(() => {}); // the `renewing` scenario: renewing for good
    }
    const account = overlay.account;
    if (cli.screenshot || account === null || !overlay.location) return null;
    const tag = `[${overlay.logName}]`;
    const runDir = overlay.location.dir;
    const claude = claudeBinary(true);
    if (!claude || renewingDirs.has(runDir)) return null;
    // Offline: not a reason to sign in again, only to wait for the network (D111).
    if (!net.isOnline()) return { kind: 'unreachable', detail: 'the computer is offline' };
    const env = renewalEnv(process.env, runDir);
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
      else if (result.kind === 'unreachable') {
        log.warn(`${tag} Renewal: Claude Code couldn't reach Anthropic (${result.detail}) after ${took} — trying again in a few minutes`);
      } else if (result.kind === 'failed') log.warn(`${tag} Renewal didn't run through: ${result.detail}`);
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
   * Codex's sign-in with a one-time code (D113): the code, and on the user's click the page that
   * takes it (the code goes to the clipboard then). Cancelling here cancels the sign-in.
   */
  async function showCodexCode(key: string, login: CodexLogin): Promise<void> {
    const { response } = await dialog.showMessageBox({
      type: 'info',
      title: 'Claude Usage',
      message: 'Sign in to ChatGPT with a one-time code',
      detail:
        'Codex’s usual browser sign-in can’t use its port (1455) on this computer, so Codex signs in with a code instead.\n\n' +
        `1. Sign in on ChatGPT’s page.\n2. Enter this code there:\n\n        ${login.userCode}\n\n` +
        'The code works for 15 minutes. Enter it only for a sign-in you started here.' +
        (process.platform === 'win32'
          ? '\n\nIf ChatGPT’s page says your workspace doesn’t allow sign-in with a code, cancel here and sign in again: Claude Usage then offers to free the port.'
          : ''),
      buttons: ['Copy code and open page', 'Cancel sign-in'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    if (codexLogins.get(key) !== login) return; // finished meanwhile
    if (response === 1) return login.cancel();
    clipboard.writeText(login.userCode ?? '');
    void openExternal(login.authUrl);
  }

  /** A sign-in still running, asked for again: its page (the user may have closed it), or its code. */
  function reopenCodexLogin(key: string, login: CodexLogin): void {
    if (login.userCode) void showCodexCode(key, login);
    else void openExternal(login.authUrl);
  }

  /**
   * Windows, before a ChatGPT sign-in (D115): when Windows keeps port 1455 reserved (Hyper-V, WSL,
   * Docker), Codex's browser sign-in can't start. The user chooses: free the port for good (Windows
   * asks for administrator rights; codex-port.ts), a one-time code instead, or nothing. Resolves
   * false when the sign-in shouldn't go on.
   */
  async function prepareCodexPort(tag: string): Promise<boolean> {
    if (process.platform !== 'win32' || (await probePort(CODEX_LOGIN_PORT)) !== 'reserved') return true;
    log.info(`${tag} ChatGPT sign-in: Windows keeps port ${CODEX_LOGIN_PORT} reserved`);
    const { response } = await dialog.showMessageBox({
      type: 'question',
      title: 'Claude Usage',
      message: 'Windows keeps ChatGPT’s sign-in port closed',
      detail:
        `Codex signs in to ChatGPT through port ${CODEX_LOGIN_PORT} on this computer, and Windows has reserved it for Hyper-V, WSL or Docker.\n\n` +
        'Claude Usage can keep this one port free for good: Windows asks for administrator permission, and WSL and Docker networking pause for a few seconds. Nothing else changes, and no restart is needed.\n\n' +
        'Or sign in with a one-time code instead (some ChatGPT workspaces don’t allow that).',
      buttons: ['Free the port', 'Use a one-time code', 'Cancel'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    if (response === 2) return false;
    if (response === 1) return true; // Codex falls back to the code by itself
    const run = await runFreePort(process.env.SystemRoot || 'C:\\Windows');
    const now = await probePort(CODEX_LOGIN_PORT);
    log.info(`${tag} Freeing port ${CODEX_LOGIN_PORT}: ${run}, the port is now ${now}`);
    if (now === 'free' || now === 'in-use') return true; // in use = a sign-in Codex still runs; it ends that one itself
    if (run === 'declined') return false; // the user said no to Windows' prompt
    const again = await dialog.showMessageBox({
      type: 'warning',
      title: 'Claude Usage',
      message: 'The port is still closed',
      detail:
        `Windows still keeps port ${CODEX_LOGIN_PORT} reserved. To free it by hand, run this in PowerShell as administrator and restart the computer:\n\n` +
        '    netsh int ipv4 set dynamicport tcp start=49152 num=16384\n\nOr sign in with a one-time code now.',
      buttons: ['Use a one-time code', 'Cancel'],
      defaultId: 0,
      cancelId: 1,
      noLink: true,
    });
    return again.response === 0;
  }

  /** Account keys whose sign-in is being prepared (the port question is open). */
  const codexPreparing = new Set<string>();

  /**
   * Starts Codex's ChatGPT sign-in for an account key and opens its page (`opened` is called then);
   * resolves with the result, or null when it didn't start. A sign-in that ends without success
   * (other than cancelled) says why. `signedIn`: Codex has the sign-in — also when Codex stored it
   * and only its account check with OpenAI failed afterwards (D117).
   */
  async function runCodexLogin(
    key: string,
    tag: string,
    opened: () => void = () => {},
  ): Promise<{ success: boolean; signedIn: boolean; error: string | null } | null> {
    const bin = codexBinary(true);
    if (!bin) {
      void getCodex();
      return null;
    }
    const running = codexLogins.get(key);
    if (running) {
      reopenCodexLogin(key, running);
      return null;
    }
    if (codexPreparing.has(key)) return null;
    codexPreparing.add(key);
    let goOn: boolean;
    try {
      goOn = await prepareCodexPort(tag);
    } finally {
      codexPreparing.delete(key);
    }
    if (!goOn) return null;
    mkdirSync(codexRunsDir, { recursive: true });
    let login: CodexLogin;
    try {
      login = await startCodexLogin(bin, app.getVersion(), { env: codexEnvFor(key), cwd: codexRunsDir });
    } catch (err) {
      log.warn(`${tag} ChatGPT sign-in through Codex didn't start: ${describeError(err)}`);
      const hint = isLoginServerError(err)
        ? 'Codex’s browser sign-in needs port 1455 on this computer, and it isn’t available' +
          (process.platform === 'win32' ? ' (Windows often reserves the ports around it for Hyper-V, WSL or Docker).' : ' (another program uses it).') +
          ' Update Codex: newer versions sign in with a one-time code instead.'
        : 'Update Codex, then try again.';
      void dialog.showMessageBox({
        type: 'warning',
        title: 'Claude Usage',
        message: 'Codex couldn’t start the ChatGPT sign-in',
        detail: `${describeError(err)}\n\n${hint}`,
        buttons: ['OK'],
      });
      return null;
    }
    codexLogins.set(key, login);
    if (login.userCode) {
      log.info(`${tag} ChatGPT sign-in through Codex: with a one-time code (the browser sign-in didn't start: ${login.browserFailed ?? 'no reason given'})`);
      void showCodexCode(key, login);
    } else {
      log.info(`${tag} ChatGPT sign-in through Codex: opened in the browser`);
      void openExternal(login.authUrl);
    }
    opened();
    const result = await login.done;
    codexLogins.delete(key);
    // Codex stored the sign-in, then its check of the account with OpenAI failed (D117): the account
    // is signed in all the same, and its card shows the limits once Codex gets through.
    const dir = codexDirOf(key);
    const checkFailed = !result.success && isCodexAccountCheckError(result.error) && dir !== null && existsSync(join(dir, CODEX_AUTH_FILE));
    if (checkFailed) {
      log.warn(`${tag} ChatGPT sign-in through Codex: signed in, but Codex's account check with OpenAI failed (${result.error}) — the account stays`);
      void dialog.showMessageBox({
        type: 'warning',
        title: 'Claude Usage',
        message: 'Signed in, but Codex can’t check the account',
        detail:
          `Codex says: ${result.error}\n\n` +
          'The sign-in worked. Right after it, Codex asks ChatGPT’s servers about the account, and that request didn’t go through. ' +
          'That happens between Codex and chatgpt.com: most often a VPN or proxy that your browser uses but Codex doesn’t, ' +
          'an antivirus that inspects secure connections, or a passing problem at OpenAI.\n\n' +
          'Claude Usage keeps the account and shows your limits as soon as Codex gets through. ' +
          'If Codex itself (its app, or codex in a terminal) shows the same error, the connection needs fixing there.',
        buttons: ['OK'],
      });
      return { ...result, signedIn: true };
    }
    log.info(`${tag} ChatGPT sign-in through Codex: ${result.success ? 'signed in' : `not signed in (${result.error ?? 'no reason given'})`}`);
    if (!result.success && !/cancel/i.test(result.error ?? '')) {
      // With a code, a workspace that forbids it shows that only on ChatGPT's page; Codex just waits.
      const why = result.error === 'timed out' ? 'The sign-in wasn’t finished within 15 minutes.' : `Codex says: ${result.error ?? 'no reason given'}`;
      const hint = login.userCode
        ? '\n\nIf ChatGPT’s page said your workspace doesn’t allow sign-in with a code, sign in again' +
          (process.platform === 'win32' ? ' and choose “Free the port”.' : ' once port 1455 is free on this computer.')
        : '';
      void dialog.showMessageBox({ type: 'warning', title: 'Claude Usage', message: 'ChatGPT sign-in didn’t finish', detail: why + hint, buttons: ['OK'] });
    }
    return { ...result, signedIn: result.success };
  }

  /** *Sign in* on a ChatGPT card (or its menu item); a card without an account signs in a new one (D104). */
  async function codexSignIn(overlay: Overlay): Promise<void> {
    if (mock) return void log.info('ChatGPT sign-in: not started in mock runs');
    const key = overlay.account;
    if (key === null) return addCodexAccountBySignIn(overlay);
    if (!isCodexKey(key)) return;
    const target = () => overlays.find((o) => o.account === key);
    // The card says "finish signing in in your browser" while Codex waits for it.
    await runCodexLogin(key, `[${overlay.logName}]`, () => target()?.setCodexSigningIn(true));
    target()?.setCodexSigningIn(false);
  }

  /** The new ChatGPT account of *Add account (sign in)…* while its sign-in runs (one at a time). */
  let pendingCodexAccount: string | null = null;

  /**
   * ChatGPT account → *Add account (sign in)…* (and *Sign in to ChatGPT* on a card without an
   * account): the app makes a new Codex folder (nextCodexFolder), Codex signs in with it through the
   * browser, and once it has, the account is added and shows in the window without an account, else
   * in a window of its own (D104). A folder left without a sign-in is removed again.
   */
  async function addCodexAccountBySignIn(asked: Overlay | null): Promise<void> {
    if (mock) return void log.info('Add ChatGPT account (sign in): not started in mock runs');
    if (pendingCodexAccount) {
      const key = codexKey(pendingCodexAccount);
      const running = codexLogins.get(key);
      if (running) reopenCodexLogin(key, running);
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
    // A card without an account says "finish signing in in your browser" while Codex waits for it.
    const waiting = asked?.account === null ? asked : null;
    try {
      const result = await runCodexLogin(codexKey(dir), '[new ChatGPT account]', () => waiting?.setNewAccountSignIn('codex'));
      waiting?.setNewAccountSignIn(null);
      if (result?.signedIn) {
        const key = resolveCodexAccount(dir);
        log.info(`[${codexLogName(key, process.platform)}] New ChatGPT account signed in`);
        showNewAccount(key, asked);
      } else if (!existsSync(join(dir, CODEX_AUTH_FILE))) {
        // Codex has ended by now (startCodexLogin / done wait for it); the retries cover a slow
        // virus scanner or indexer that still holds one of its files on Windows.
        try {
          rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
        } catch (err) {
          log.warn(`Add ChatGPT account: its unused folder stays (${describeError(err)})`);
        }
      }
    } catch (err) {
      waiting?.setNewAccountSignIn(null);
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
    if (!overlay?.interactive || typeof on !== 'boolean') return;
    overlay.setCompact(on);
    updateTray();
  });
  ipcMain.on('menu:show', (event) => {
    const overlay = overlayOf(event);
    if (overlay?.interactive) menuFor(overlay).popup({ window: overlay.win });
  });
  ipcMain.on('window:close', (event) => {
    const overlay = overlayOf(event);
    if (overlay?.interactive && overlays.length > 1) closeWindow(overlay, 'close button');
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
  // A card without an account: "Sign in to ChatGPT" — a new ChatGPT account, shown in that window (D104).
  ipcMain.on('codex:sign-in-new', (event) => {
    const overlay = overlayOf(event);
    if (overlay?.account === null) void addCodexAccountBySignIn(overlay);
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
    if (overlay && typeof width === 'number' && Number.isFinite(width) && width > 0 &&
        typeof height === 'number' && Number.isFinite(height) && height > 0) overlay.resized(width, height);
  });

  // --- Displays, helper processes, power ----------------------------------------------------------
  // One log line per burst: a monitor change fires 'display-metrics-changed' several times in a row.
  let displaysLogTimer: NodeJS.Timeout | null = null;
  const onDisplaysChanged = (what: string) => () => {
    if (displaysLogTimer) clearTimeout(displaysLogTimer);
    displaysLogTimer = setTimeout(() => log.info(`Displays changed (${what}): ${screen.getAllDisplays().length} display(s)`), 1000);
    for (const overlay of overlays) {
      overlay.cancelDrag();
      if (!overlay.grouped) overlay.ensureOnScreen();
    }
    groups.ensureOnScreen();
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
      if (quitting) return;
      if (!cli.screenshot) groups.recreate(); // first, so the rebuilt windows come above the new frames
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
  // or the window without an account — else the main window — switches to it; then everything shows.
  app.on('second-instance', (_event, argv, workingDirectory) => {
    const into = () => overlays.find((o) => o.account === null) ?? overlays[0];
    const dir = folderFromArgs(argv, workingDirectory);
    if (dir !== undefined) {
      const account = resolveAccount(dir);
      const target = into();
      if (target && !overlays.some((o) => o.account === account)) switchToAccount(target, account);
    }
    const codexDir = codexHomeFromArgs(argv, workingDirectory);
    if (codexDir !== undefined) {
      const key = resolveCodexAccount(codexDir);
      const target = into();
      if (target && !overlays.some((o) => o.account === key)) switchToAccount(target, key);
    }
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
      if (signedInThere(dir)) {
        // Signed in after all: the window without an account shows it next time.
        const account = resolveAccount(dir);
        const { windows } = settings.get();
        if (windows.some((w) => w.account === null)) settings.update({ windows: windows.map((w) => (w.account === null ? { ...w, account } : w)) });
      } else {
        removeUnusedFolder(dir);
      }
    }
    stopWatchingDesktop();
    for (const login of codexLogins.values()) login.cancel(); // Codex's sign-in waits no longer
    picker.close();
    editor.close();
    for (const overlay of overlays) overlay.syncDesktop(); // adopt while peers are still known
    groups.syncHeaders();
    groups.dispose();
    for (const overlay of overlays) overlay.stop();
    desktops.dispose();
    updater.stop();
    settings.flush();
    trayCard.close();
    tray.destroy();
  });
  app.on('will-quit', () => unregisterShortcuts());

  // Screenshot runs: every window is captured once all have been fitted — or, with
  // --tray-card, the tray card, opened as if the cursor were on the tray icon (D108).
  let captureStarted = false;
  function captureOnce(file: string): void {
    if (captureStarted) return;
    captureStarted = true;
    if (cli.trayCard) {
      trayCard.hover(tray.bounds(), 0);
      void captureAndQuit(() => (trayCard.window ? [trayCard.window] : []), file);
    } else {
      const shot = cli.groupShot;
      const group = settings.get().customGroups[0];
      if (group && (shot === 'create' || shot === 'rename' || shot === 'invalid')) {
        editor.open(shot === 'rename' ? { kind: 'rename', id: group.id, name: group.name } : { kind: 'create', card: null },
          () => true, shot === 'invalid');
        void captureAndQuit(() => (editor.window?.isVisible() ? [editor.window] : []), file);
      } else {
        void captureAndQuit(() => {
          const all = groups.screenshots();
          return shot ? (shot === 'personal' ? all.slice(1, 2) : all.slice(0, 1)) : all;
        }, file);
      }
    }
  }

  // Before D104 the app showed Claude Code's and Codex's own sign-in as "default" accounts and kept
  // their cached data in userData itself and in the state folder of `codex:default`. They are never
  // shown any more (D104): their data goes too (the app's own cache only; nothing of Claude Code's or
  // Codex's is touched).
  if (!cli.mock) {
    try {
      for (const name of ['last-usage.json', 'usage-history.json', 'notifications.json']) rmSync(join(userData, name), { force: true });
      rmSync(join(userData, 'accounts', createHash('sha256').update('codex:default').digest('hex').slice(0, 12)), { recursive: true, force: true });
    } catch (err) {
      log.warn(`Could not remove the old default accounts' cached data: ${describeError(err)}`);
    }
  }
  // start() synchronously updates the tray. Resolve the first layout with every restored card
  // present so the first saved member determines the desktop set regardless of opening order.
  for (const { account } of settings.get().windows) addOverlay(account, true);
  for (const overlay of overlays) overlay.start();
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
      'Choose Grouping → Custom to mix accounts. Use Custom Groups in the tray to show, expand or unlock a group.',
      `Electron ${process.versions.electron} · Chromium ${process.versions.chrome} · Node ${process.versions.node}`,
      '',
      'License: MIT. Not affiliated with Anthropic or OpenAI.',
    ].join('\n'),
    icon: nativeImage.createFromPath(APP_ICON_PATH).resize({ width: 64, height: 64, quality: 'best' }),
    buttons: ['OK'],
  });
}

/** A group in a screenshot run (Phase 14): its frame window and the windows packed on it. */
interface GroupShot {
  frame: BrowserWindow;
  members: BrowserWindow[];
}

/**
 * One picture of a group: the frame and its windows are captured one by one and laid over each other
 * where they are on the screen, in a hidden page of the frame's size (screenshot runs only).
 */
async function captureGroup({ frame, members }: GroupShot): Promise<Electron.NativeImage> {
  const origin = frame.getBounds();
  const layers = [frame, ...members];
  const shots = await Promise.all(layers.map((win) => win.webContents.capturePage()));
  const images = layers.map((win, i) => {
    const b = win.getBounds();
    return `<img style="position:absolute;left:${b.x - origin.x}px;top:${b.y - origin.y}px;width:${b.width}px;height:${b.height}px" src="${shots[i]?.toDataURL() ?? ''}">`;
  });
  const page = join(tmpdir(), `claude-usage-group-${process.pid}.html`);
  await writeFile(page, `<!doctype html><body style="margin:0;background:transparent;overflow:hidden">${images.join('')}</body>`);
  const win = new BrowserWindow({ ...origin, show: false, frame: false, transparent: true, backgroundColor: '#00000000', hasShadow: false, skipTaskbar: true });
  win.setBounds(origin); // Windows cuts a new window to its display's size (a group at 2× can be wider), not a resized one
  try {
    await win.loadFile(page);
    win.showInactive();
    await new Promise((r) => setTimeout(r, 400));
    return await win.webContents.capturePage();
  } finally {
    win.destroy();
    rmSync(page, { force: true });
  }
}

/** Saves every window (a group as one picture) to a PNG: the first to `file`, the others to `<file>-2.png`, `<file>-3.png` … */
async function captureAndQuit(windows: () => Array<BrowserWindow | GroupShot>, file: string): Promise<void> {
  await new Promise((r) => setTimeout(r, 1500)); // let data arrive and animations settle
  let failed = false;
  try {
    const shots = windows();
    if (!shots.length) throw new Error('No windows to capture');
    for (const [i, win] of shots.entries()) {
      const target = i === 0 ? file : file.replace(/(\.png)?$/i, `-${i + 1}.png`);
      const image = 'frame' in win ? await captureGroup(win) : await win.webContents.capturePage();
      await writeFile(target, image.toPNG());
      console.log(`Screenshot saved to ${target}`);
    }
  } catch (err) {
    console.error('Screenshot failed:', err);
    failed = true;
  }
  app.exit(failed ? 1 : 0);
}
