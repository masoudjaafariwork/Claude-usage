// One overlay window and the account it shows (Phase 7). Every window has an account of its own — a
// Claude Code config folder or a Codex folder, never one another window shows — with that account's
// usage service (its own requests, one per interval), cached snapshot, pace history, notification
// records and credentials watch, plus the window's own position and view (expanded / compact). One
// window may have no account yet: its card asks to sign in (D104). Custom groups can override opacity and add
// a lock. Global controls live in main.ts, which reaches the windows through this class.
import { screen, shell, type BrowserWindow, type Rectangle } from 'electron';
import type { ChildProcess } from 'node:child_process';
import { watch, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { AccountInfo, AppState, ClaudeCodeView, CodexView, Provider, SourceId, SourceMode, Status, UsageSnapshot } from '../shared/types';
import { CardMotion } from './card-motion';
import { accountLogName, type ClaudeCodeLocation } from './claude-accounts';
import { CODEX_AUTH_FILE, codexLogName, providerOf } from './codex-accounts';
import { gatherLaunchFacts, planClaudeCodeLaunch, runLaunchPlan } from './claude-code-launcher';
import { RenewalSchedule, type RenewalResult } from './claude-code-renewal';
import { watchFileInDirs } from './file-watch';
import { customGroupForAccount } from './group-membership';
import { presentation } from './group-presentation';
import { HoverWatch } from './hover';
import { describeError, type RotatingLog } from './log';
import { Notifier } from './notifications';
import { UsageHistory, type HistoryPoint } from './pace';
import { AttemptBudget, describeProcessGone, isCleanExit } from './recovery-core';
import { DEFAULT_WINDOW, stepScale, type SettingsStore, type WindowSettings } from './settings';
import { loadSnapshot, saveSnapshot } from './snapshot-cache';
import { AUTO_ORDER, CODEX_AUTO_ORDER, UsageService } from './usage-service';
import type { UsageSource } from './usage-source';
import type { VirtualDesktops } from './virtual-desktops';
import { desktopLogName, type DesktopSet } from './virtual-desktops-core';
import { applyAlwaysOnTop, applyLocked, createOverlayWindow, fittedSize, isReachable } from './window';
import { freeBounds, freeSpot, placedBounds, releaseBounds, type Placement } from './window-core';

/** What a window needs from the rest of the app (main.ts). */
export interface OverlayHost {
  readonly settings: SettingsStore;
  readonly log: RotatingLog;
  /** Mock run: no credentials watch. */
  readonly mock: boolean;
  /** Screenshot run: no hover, no notifications, no window rebuilds. */
  readonly screenshot: boolean;
  readonly home: string;
  /** Where a Claude Code account's sign-in lives; null for a ChatGPT account and for no account. */
  locationOf(account: string | null): ClaudeCodeLocation | null;
  /** The Codex folder (CODEX_HOME) of a ChatGPT account key (Phase 12). */
  codexHomeOf(account: string): string | null;
  /** A Codex the overlay can run was found (Phase 12): the card offers Sign in, else Get Codex. */
  codexInstalled(): boolean;
  /** The account's own file (cached snapshot, pace history, notification records); null = memory only (mock runs, no account). */
  accountFile(account: string | null, name: string): string | null;
  /** The account as its `.claude.json` says: shown on the card before any data. */
  accountInfo(account: string | null): AccountInfo | null;
  /** Whose limits a notification is about while several windows are open; null with one window. */
  notificationLabel(account: string | null): string | null;
  /** Bounds of the other overlay windows: a new or reset window goes next to them. */
  otherBounds(overlay: Overlay): Rectangle[];
  canClose(): boolean;
  updateReady(): boolean;
  unlockShortcut(): string | null;
  isQuitting(): boolean;
  isScreenLocked(): boolean;
  /** Something the tray or the menus show has changed. */
  changed(): void;
  showMenu(overlay: Overlay): void;
  /** Alt+F4 & co.: closed while another window is open, otherwise hidden (main.ts decides). */
  requestClose(overlay: Overlay): void;
  /** Ctrl +/-/0 or Ctrl+wheel over a window: the Size setting (all windows). */
  setScale(scale: number): void;
  /** Clicking one of this account's notifications: every window shows, this one on its own desktop if need be. */
  reveal(overlay: Overlay): void;
  /** Places windows on their virtual desktops (Phase 10). */
  readonly desktops: VirtualDesktops;
  /** Claude Code rewrote this account's credentials (e.g. `/login`): the menu's e-mails are read again. */
  credentialsChanged(): void;
  /** A Claude Code the overlay can run was found (Phase 8): the card offers Sign in, else Install. */
  claudeCodeInstalled(): boolean;
  /**
   * Lets Claude Code renew this window's expired sign-in in the background (its local `/usage`,
   * claude-code-renewal.ts); `started` is called when Claude Code actually runs. Null when it didn't
   * run: no (recent enough) Claude Code, offline, stopped for this account, already running.
   */
  renewSignIn(overlay: Overlay, started: () => void): Promise<RenewalResult | null>;
  /** Ready for presentation, even if the group keeps this card hidden. */
  fittedFirstTime(overlay: Overlay): void;
  /** Windows adopted a desktop change in Task View. Keep the rest of the group with it. */
  desktopChanged(overlay: Overlay, set: DesktopSet): void;
  /** A grouped window (Phase 14) was fitted to its content: its group's frame and slots follow. */
  fitted(overlay: Overlay): void;
  dragContext(overlay: Overlay): string | null;
  dropped(overlay: Overlay): boolean;
  /** The blank-overlay watchdog saw a rebuilt window go blank again: restart the app (D60). */
  blankAfterRebuild(): void;
}

export interface OverlaySetup {
  /** The account to show: a Claude Code config folder, a ChatGPT account key (`codex:…`), or null for none yet. */
  account: string | null;
  /**
   * The window's sources — Claude's and Codex's; they read the overlay's current account, which a
   * switch changes (also from Claude to ChatGPT and back), and the service uses the account's own.
   */
  sources(overlay: Overlay): Partial<Record<SourceId, UsageSource>>;
  initialSnapshot: UsageSnapshot | null;
  /** History to start with when the account's history lives only in memory (mock runs). */
  initialHistory?: HistoryPoint[];
  /** Show the window once its content is fitted (false while the other overlays are hidden). */
  show: boolean;
}

/** Auto with nothing set up: what a card says (usage-service.ts → autoStatus). */
const CLAUDE_NOT_SET_UP: Status = { kind: 'no-credentials', message: 'Sign in to Claude Code to see this account’s limits.' };
const CODEX_NOT_SET_UP: Status = { kind: 'no-credentials', message: 'Sign in with your ChatGPT account through Codex to see its limits.' };
/** A window without an account (D104): nothing to read, only a sign-in to offer. */
const NO_ACCOUNT: Status = { kind: 'no-credentials', message: 'Sign in to Claude or ChatGPT to see your limits.' };

export class Overlay {
  /**
   * The account shown — a Claude Code config folder or a ChatGPT account (`codex:<folder>`, Phase 12),
   * null while there is none yet (D104). Its key in `settings.windows`.
   */
  account: string | null;
  /** Where a Claude account's sign-in lives; null for a ChatGPT account and for no account. */
  location: ClaudeCodeLocation | null;
  readonly service: UsageService;
  /** `let`-like: rebuilt in place after the GPU process dies or the page went blank (recreateWindow). */
  win: BrowserWindow;
  /**
   * Packed into a resolved group (groups.ts sets it): the group's frame decides where the
   * window is until a completed drag changes its assignment.
   */
  grouped = false;

  private readonly host: OverlayHost;
  private restoredPosition: boolean;
  private history: UsageHistory;
  private forecast: Record<string, string> = {};
  private readonly notifier: Notifier;
  private stopWatchingCredentials: () => void;
  /** `fetchedAt` of the last snapshot that went into the history and the notification check. */
  private lastSeenAt: string | null = null;
  private lastClaudeCodeLaunch = 0;
  /** Background renewal of an expired sign-in through Claude Code (Phase 8). */
  private renewal = new RenewalSchedule();
  /** The host's renewSignIn() for this account while it runs (its checks, then maybe Claude Code). */
  private renewCall: Promise<void> | null = null;
  /** Claude Code itself runs for it (the card says "Renewing sign-in…"). */
  private renewing = false;
  /**
   * A renewal since the last good snapshot ended without bringing the account back, or couldn't run:
   * the card offers *Sign in*, and later tries (its schedule) run without hiding it (D106).
   */
  private renewalFailed = false;
  /**
   * The last renewal couldn't reach Anthropic (offline, a VPN or network change): the card says so
   * instead of asking to sign in, and the next try comes within minutes (D111).
   */
  private renewUnreachable = false;
  /** Claude Code said the account isn't signed in any more: only signing in again helps. */
  private signInEnded = false;
  /** Renewals in a row in which Claude Code had no plan usage to show (its sign-in didn't renew). */
  private noUsageRuns = 0;
  /** A sign-in terminal is open for this account: its files are checked every 2 s (watchSignIn). */
  private signInTimer: NodeJS.Timeout | null = null;
  /** Codex's ChatGPT sign-in is open in the browser for this account (Phase 12; main.ts runs it). */
  private codexSigningIn = false;
  /** A window without an account: the sign-in of the new account it will show is running (D104; main.ts runs it). */
  private newAccountSignIn: Provider | null = null;
  /** Stops watching Codex's session logs (ChatGPT windows). */
  private stopWatchingLogs: () => void = () => {};
  /** The renderer has reported its size or the first-fit timeout elapsed. */
  private readyForDisplay = false;
  /** Global visibility intent survives group suppression and native window replacement. */
  requested: boolean;
  private nativeLock?: boolean;
  private hovered = false;
  private ownHover = false;
  /** Last content size reported by the renderer, in CSS pixels (the window needs it × zoom factor). */
  private contentSize: { width: number; height: number; compact: boolean } | null = null;
  private pendingReleaseFit = false;
  private placement?: Placement;
  private motion!: CardMotion;
  private firstShowTimer: NodeJS.Timeout | null = null;
  private blankTimer: NodeJS.Timeout | null = null;
  private lastBlankRebuild = 0;
  /** The watchdog found the window on another virtual desktop: once back, it waits one more round. */
  private blankGrace = false;
  private activateCheckTimer: NodeJS.Timeout | null = null;
  /** Crash loops: the page is reloaded at most 3 times in 10 minutes. */
  private readonly reloadBudget = new AttemptBudget(3, 10 * 60_000);
  private readonly hover: HoverWatch;
  private disposed = false;

  constructor(host: OverlayHost, setup: OverlaySetup) {
    this.host = host;
    this.account = setup.account;
    this.location = host.locationOf(setup.account);
    const { settings } = host;
    this.service = new UsageService(
      {
        sources: setup.sources(this),
        mode: () => this.sourceMode,
        // No account: Auto with no source at all, so every poll ends in "sign in" and reads nothing.
        autoOrder: () => (this.account === null ? [] : this.provider === 'codex' ? CODEX_AUTO_ORDER : AUTO_ORDER),
        serviceName: () => (this.provider === 'codex' ? 'OpenAI' : 'Anthropic'),
        notSetUp: () => (this.account === null ? NO_ACCOUNT : this.provider === 'codex' ? CODEX_NOT_SET_UP : CLAUDE_NOT_SET_UP),
        intervalSec: () => settings.get().refreshIntervalSec,
        log: (level, line) => host.log.write(level, `[${this.logName}] ${line}`),
      },
      setup.initialSnapshot,
    );
    // Snapshot history for the pace forecast (last 24 h, per account; mock runs keep theirs in memory).
    this.history = new UsageHistory(host.accountFile(setup.account, 'usage-history.json'), setup.initialHistory);
    this.notifier = new Notifier({ file: host.accountFile(setup.account, 'notifications.json'), onClick: () => host.reveal(this), log: host.log.write });
    this.stopWatchingCredentials = this.watchCredentials();
    this.stopWatchingLogs = this.watchCodexLogs();
    this.requested = setup.show;
    const created = createOverlayWindow(settings.get(), this.view.position, host.otherBounds(this));
    this.win = created.win;
    this.restoredPosition = created.restoredPosition;
    this.placeOnDesktop(); // macOS: Spaces before the first show; Windows moves it once shown

    // A see-through overlay turns fully opaque while the cursor is over it (D57). Windows and Linux
    // compare physical pixels: with displays at different scale factors, the DIP bounds of a window
    // lying across two of them don't line up with the cursor's DIP position.
    const physical = process.platform !== 'darwin';
    this.hover = new HoverWatch({
      cursor: () => (physical ? screen.dipToScreenPoint(screen.getCursorScreenPoint()) : screen.getCursorScreenPoint()),
      bounds: () => (physical ? screen.dipToScreenRect(this.win, this.win.getBounds()) : this.win.getBounds()),
      onThisDesktop: () => this.isOnThisDesktop(),
      onChange: (hovered) => this.setHovered(hovered),
    });

    this.service.on('change', () => this.onUsageChange());
    this.attachWindowHandlers();
  }

  /** How the log names this window's account (no folder paths). */
  get logName(): string {
    return this.account !== null && this.provider === 'codex' ? codexLogName(this.account, process.platform) : accountLogName(this.account, process.platform);
  }

  /** Claude or ChatGPT (Phase 12), from the account key. */
  get provider(): Provider {
    return providerOf(this.account);
  }

  /** The Codex folder of a ChatGPT window (CODEX_HOME); null for a Claude window. */
  get codexHome(): string | null {
    return this.account !== null && this.provider === 'codex' ? this.host.codexHomeOf(this.account) : null;
  }

  /** The source mode of this window's provider (always Auto without an account: it has no sources). */
  get sourceMode(): SourceMode {
    const current = this.host.settings.get();
    if (this.account === null) return 'auto';
    return this.provider === 'codex' ? current.codexSource : current.source;
  }

  /** The renderer's first size report has come: the window has its real size. */
  get fitted(): boolean {
    return this.readyForDisplay;
  }

  /** The size the window should have (DIPs): its content at the Size setting — what it has, until the renderer has reported. */
  get size(): { width: number; height: number } {
    if (!this.contentSize) {
      const { width, height } = this.win.getBounds();
      return { width, height };
    }
    const { scale } = this.host.settings.get();
    return fittedSize(this.contentSize.width * scale, this.contentSize.height * scale);
  }

  /**
   * Place either kind of card at its fitted size. Calling `setPosition` on a display
   * scaled 125 % or 150 % reads the size back in rounded DIPs and writes it again. The window
   * grows by a pixel with every move. A pixel of rounding against the wanted size is left alone.
   */
  moveTo(x: number, y: number): void {
    if (this.win.isDestroyed()) return;
    const { width, height } = this.size;
    const wanted = { x, y, width, height };
    const now = this.win.getBounds();
    const previous = placedBounds(now, this.placement);
    if (now.x === x && now.y === y &&
        ((previous.width === width && previous.height === height) ||
         (Math.abs(now.width - width) <= 1 && Math.abs(now.height - height) <= 1))) {
      this.placement = { wanted, actual: now };
      return;
    }
    // A native move event can arrive during setBounds or after it returns.
    this.motion.place(wanted, () => this.win.setBounds(wanted));
    this.placement = { wanted, actual: this.win.getBounds() };
  }

  /** Leave a dragged card alone until its drop has been hit-tested. */
  get isDragging(): boolean {
    return this.motion.active;
  }

  cancelDrag(): void {
    this.motion.cancel();
  }

  revalidateDrag(): void {
    this.motion.revalidate();
  }

  /** This window's own settings: position and view. */
  get view(): Readonly<WindowSettings> {
    return this.host.settings.get().windows.find((w) => w.account === this.account) ?? DEFAULT_WINDOW;
  }

  private updateView(patch: Partial<WindowSettings>): void {
    const { settings } = this.host;
    settings.update({ windows: settings.get().windows.map((w) => (w.account === this.account ? { ...w, ...patch } : w)) });
  }

  start(): void {
    this.service.start();
  }

  get customGroup() {
    const settings = this.host.settings.get();
    return settings.groupMode === 'custom' ? customGroupForAccount(settings.customGroups, this.account) : undefined;
  }

  get look() {
    return presentation(this.host.settings.get(), this.customGroup, this.requested);
  }

  get interactive(): boolean {
    return this.isVisible() && this.look.draggable;
  }

  state(): AppState {
    const { host, service } = this;
    const current = host.settings.get();
    const group = this.customGroup;
    const { opacity, locked } = this.look;
    return {
      snapshot: service.snapshot,
      status: service.status,
      refreshing: service.refreshing,
      view: {
        compact: this.view.compact,
        opacity,
        compactHidden: current.compactHidden,
        locked,
        unlockShortcut: group?.locked ? null : host.unlockShortcut(),
        showAccount: current.showAccount,
      },
      provider: this.provider,
      sourceMode: this.sourceMode,
      selectedAccount: this.account === null ? null : host.accountInfo(this.account),
      noAccount: this.account === null,
      claudeCode: this.claudeCodeView(),
      codex: this.codexView(),
      canClose: host.canClose(),
      updateReady: host.updateReady(),
      forecast: service.status.kind === 'ok' ? this.forecast : {},
    };
  }

  /** Sends the current state to the page. */
  send(): void {
    if (!this.win.isDestroyed()) this.win.webContents.send('state:changed', this.state());
  }

  // --- The account ---------------------------------------------------------------------------------

  /**
   * Shows another account in this window (Phase 6's switch). Everything that belongs to an account
   * follows: sign-in, credentials watch, cached snapshot, pace history and notification records; a
   * request still running for the previous account is dropped (UsageService.accountChanged). The
   * caller has made sure no other window shows it and the folder is in the settings.
   */
  switchAccount(account: string | null): void {
    if (account === this.account) return;
    const before = this.logName;
    this.cancelDrag();
    const { x, y } = this.win.getBounds();
    this.updateView({ account, position: { x, y } });
    this.account = account;
    this.location = this.host.locationOf(account);
    this.stopWatchingCredentials();
    this.stopWatchingCredentials = this.watchCredentials();
    this.stopWatchingLogs();
    this.stopWatchingLogs = this.watchCodexLogs();
    this.codexSigningIn = false;
    this.newAccountSignIn = null;
    this.history = new UsageHistory(this.host.accountFile(account, 'usage-history.json'));
    this.forecast = {};
    this.notifier.useRecords(this.host.accountFile(account, 'notifications.json'));
    this.lastSeenAt = null;
    this.renewal = new RenewalSchedule();
    this.renewCall = null; // a run still going for the previous account ends unseen
    this.renewing = false;
    this.renewalFailed = false;
    this.renewUnreachable = false;
    this.signInEnded = false;
    this.noUsageRuns = 0;
    this.stopSignInWatch();
    this.host.log.info(`[${before}] Account → ${this.logName}`);
    const cache = this.host.accountFile(account, 'last-usage.json');
    this.service.accountChanged(cache ? loadSnapshot(cache) : null);
  }

  refresh(): void {
    this.service.refreshNow();
  }

  /** Opens Claude Code for this account, so it renews its own sign-in (D34, D53). */
  openClaudeCode(): void {
    if (!this.location || Date.now() - this.lastClaudeCodeLaunch < 5000) return; // a double click opens one window, not two
    this.lastClaudeCodeLaunch = Date.now();
    const plan = planClaudeCodeLaunch(gatherLaunchFacts(process.platform, process.env, this.host.home, this.location.dir, tmpdir()));
    runLaunchPlan(plan, `[${this.logName}] Open Claude Code`, (url) => shell.openExternal(url), this.host.log.write).catch((err: unknown) =>
      this.host.log.warn(`Open Claude Code failed: ${describeError(err)}`),
    );
  }

  /**
   * Claude Code rewrites its credentials file when it renews its token: recover in seconds, not 60 s.
   * A ChatGPT window watches Codex's `auth.json` the same way — only that it changed (a sign-in or
   * sign-out in Codex), never what is in it.
   */
  private watchCredentials(): () => void {
    if (this.host.mock) return () => {};
    const codexHome = this.codexHome;
    if (codexHome !== null) return watchFileInDirs([codexHome], CODEX_AUTH_FILE, () => this.credentialsChanged());
    if (!this.location) return () => {}; // no account: nothing to watch
    return watchFileInDirs([this.location.dir], '.credentials.json', () => this.credentialsChanged());
  }

  /**
   * Codex writes the limits into its session logs while the user works with it: the logs source reads
   * them again at once when it is (or may become) the source. Folder events only; nothing is read here.
   */
  private watchCodexLogs(): () => void {
    const codexHome = this.codexHome;
    if (this.host.mock || codexHome === null) return () => {};
    let timer: NodeJS.Timeout | null = null;
    try {
      const watcher = watch(join(codexHome, 'sessions'), { recursive: true, persistent: false }, (_event, name) => {
        if (name && !String(name).endsWith('.jsonl')) return;
        if (timer) clearTimeout(timer);
        timer = setTimeout(() => this.service.localDataChanged('codex-logs'), 2000);
      });
      watcher.on('error', () => watcher.close());
      return () => {
        if (timer) clearTimeout(timer);
        watcher.close();
      };
    } catch {
      return () => {}; // no sessions folder yet (Codex never ran here): polls still read it
    }
  }

  /** Claude Code renewed, signed in or signed out this account. */
  private credentialsChanged(): void {
    this.signInEnded = false; // a new sign-in; if it is gone after all, the next renewal says so again
    this.renewUnreachable = false;
    this.service.credentialsChanged();
    this.host.credentialsChanged(); // `/login` rewrites it too
  }

  // --- Sign-in through Claude Code (Phase 8) ---------------------------------------------------------

  private claudeCodeView(): ClaudeCodeView {
    const claude = this.provider === 'claude';
    // From the moment a renewal is asked for (its checks first, then Claude Code), so the card
    // doesn't flash *Sign in* before it; not again once one failed (D106).
    const renewing = !this.renewalFailed && (this.renewing || this.renewCall !== null);
    return {
      installed: claude && this.host.claudeCodeInstalled(),
      renewing,
      unreachable: !renewing && this.renewUnreachable,
      signInEnded: this.signInEnded,
      signingIn: this.signInTimer !== null || this.newAccountSignIn === 'claude',
    };
  }

  private codexView(): CodexView {
    return {
      installed: (this.provider === 'codex' || this.account === null) && this.host.codexInstalled(),
      signingIn: this.codexSigningIn || this.newAccountSignIn === 'codex',
    };
  }

  /**
   * A window without an account: the sign-in of a new Claude or ChatGPT account runs for it (main.ts),
   * and the card says to finish it; null when it ended. The new account then shows here (D104).
   */
  setNewAccountSignIn(provider: Provider | null): void {
    if (this.newAccountSignIn === provider || (provider !== null && this.account !== null)) return;
    this.newAccountSignIn = provider;
    this.send();
    this.host.changed();
  }

  /**
   * Codex's ChatGPT sign-in for this account opened in the browser (true) or ended (false; main.ts
   * runs it, codex-app-server.ts). Afterwards Codex's sign-in file has changed: look again at once.
   */
  setCodexSigningIn(on: boolean): void {
    if (this.codexSigningIn === on) return;
    this.codexSigningIn = on;
    if (!on) this.credentialsChanged();
    this.send();
    this.host.changed();
  }

  /**
   * A sign-in terminal was opened for this account (`terminal`: the process that lasts as long as
   * its window, when the OS tells). The folder may not exist yet, so a file watch can't see the
   * result: its files are looked at every 2 s until the account shows numbers, the window is
   * closed, or 15 minutes have passed.
   */
  watchSignIn(terminal: ChildProcess | null): void {
    this.stopSignInWatch();
    this.signInEnded = false;
    const deadline = Date.now() + 15 * 60_000;
    let seen = this.signInStamp();
    const look = () => {
      const stamp = this.signInStamp();
      if (stamp === seen) return;
      seen = stamp;
      this.stopWatchingCredentials(); // the folder may exist only now
      this.stopWatchingCredentials = this.watchCredentials();
      this.credentialsChanged();
    };
    this.signInTimer = setInterval(() => {
      look();
      if (Date.now() > deadline) this.stopSignInWatch();
    }, 2000);
    terminal?.on('exit', () => {
      look();
      setTimeout(() => this.stopSignInWatch(), 3000); // Claude Code may still be writing
    });
    this.send();
    this.host.changed();
  }

  private stopSignInWatch(): void {
    if (!this.signInTimer) return;
    clearInterval(this.signInTimer);
    this.signInTimer = null;
    if (!this.disposed) {
      this.send();
      this.host.changed();
    }
  }

  /** Changes whenever Claude Code writes the account's sign-in or account file (the Keychain has no file: `.claude.json` changes too). */
  private signInStamp(): string {
    const mtime = (file: string) => {
      try {
        return String(statSync(file).mtimeMs);
      } catch {
        return '-';
      }
    };
    if (!this.location) return '';
    return `${mtime(join(this.location.dir, '.credentials.json'))}|${mtime(this.location.accountFile)}`;
  }

  /**
   * Claude Code's sign-in for this account has expired (also behind Claude Desktop's numbers in
   * Auto): let Claude Code renew it in the background, when the schedule allows.
   */
  maybeRenew(): void {
    const { service } = this;
    if (this.provider !== 'claude') return; // Codex renews its own sign-in whenever it runs (Phase 12)
    const claudeCode = service.status.kind === 'token-expired' ? service.status : service.unavailable['claude-code'];
    const renewable = claudeCode?.kind === 'token-expired' && (claudeCode.reason === 'expired' || claudeCode.reason === 'rejected');
    if (!renewable || this.renewCall || this.signInEnded || this.disposed || !this.renewal.due(Date.now())) return;
    if (!this.host.settings.get().autoRenew) return;
    const schedule = this.renewal; // replaced when the window switches to another account
    const current = () => schedule === this.renewal && !this.disposed;
    const call: Promise<void> = this.host
      .renewSignIn(this, () => {
        if (!current()) return;
        this.renewing = true;
        this.send();
        this.host.changed();
      })
      .catch((err: unknown) => {
        this.host.log.warn(`[${this.logName}] Renewal failed: ${describeError(err)}`);
        return null;
      })
      .then((result) => {
        if (this.renewCall === call) this.renewCall = null;
        if (current()) this.renewed(result); // else: about another account, or the window is gone
      });
    this.renewCall = call;
  }

  private renewed(result: RenewalResult | null): void {
    this.renewing = false;
    // Anthropic couldn't be reached (offline, a VPN or network change): nothing is known about the
    // sign-in — the card says "can't reach", the next try comes within minutes, and nothing below
    // changes (D111).
    const unreachable = result?.kind === 'unreachable';
    this.renewUnreachable = unreachable;
    // Not renewed, or it couldn't run at all (no usable Claude Code, stopped): the card asks to sign
    // in. A renewal that worked brings a good snapshot, which clears this again.
    if (result?.kind !== 'renewed' && !unreachable) this.renewalFailed = true;
    if (result) this.renewal.attempted(Date.now(), !unreachable);
    // Twice (an hour apart) no plan usage although online: the sign-in is gone, not the network.
    if (!unreachable) this.noUsageRuns = result?.kind === 'no-usage' ? this.noUsageRuns + 1 : result ? 0 : this.noUsageRuns;
    if (result?.kind === 'signed-out' || this.noUsageRuns >= 2) this.signInEnded = true;
    // Claude Code rewrote the sign-in (the file watch sees it too; the macOS Keychain has no file).
    if (result?.kind === 'renewed') this.service.signInRenewed();
    this.send();
    this.host.changed();
  }

  // Every fresh snapshot: history, forecast, notifications, cache. Stale data (status not ok) is
  // left alone.
  private onUsageChange(): void {
    const snapshot = this.service.snapshot;
    if (this.service.status.kind === 'ok' && snapshot && snapshot.fetchedAt !== this.lastSeenAt) {
      this.lastSeenAt = snapshot.fetchedAt;
      this.history.add(snapshot);
      this.forecast = this.history.forecasts(snapshot.meters);
      if (!this.host.screenshot) {
        const { notifyAt, notifyReset } = this.host.settings.get();
        this.notifier.check(
          snapshot,
          { thresholds: notifyAt, reset: notifyReset },
          this.forecast,
          this.host.notificationLabel(this.account),
          this.provider === 'codex' ? 'ChatGPT' : null,
        );
      }
      const cache = this.host.accountFile(this.account, 'last-usage.json');
      if (cache) saveSnapshot(cache, snapshot);
    }
    if (this.service.status.kind === 'ok' && snapshot?.source === 'claude-code') {
      // Claude Code's sign-in works (again): a renewal, if any, did its job.
      this.renewal.succeeded();
      this.renewalFailed = false;
      this.renewUnreachable = false;
      this.signInEnded = false;
      this.noUsageRuns = 0;
      this.stopSignInWatch();
    }
    this.maybeRenew();
    this.send();
    this.host.changed();
  }

  // --- The window ----------------------------------------------------------------------------------

  /** Shown — possibly on another virtual desktop (isVisibleHere). */
  isVisible(): boolean {
    return !this.win.isDestroyed() && this.win.isVisible();
  }

  /** Shown on the desktop the user is on: show / hide treats a window on another desktop as hidden (Phase 10). */
  isVisibleHere(): boolean {
    return this.isVisible() && this.isOnThisDesktop();
  }

  /** False only while the window is on another virtual desktop (Windows; elsewhere it can't be told). */
  isOnThisDesktop(): boolean {
    return this.host.desktops.isOnCurrentDesktop(this.win);
  }

  /** Reconcile after group placement and on first fit. Suppression never changes global intent. */
  applyPresentation(grouped: boolean): void {
    const released = this.grouped && !grouped;
    this.grouped = grouped;
    const { locked, cards } = this.look;
    if (grouped) this.pendingReleaseFit = false;
    if (released) {
      // The hidden page may still be measuring Expand All, or a locked pill
      // may be about to regain the wider button bar.
      this.pendingReleaseFit = this.contentSize?.compact !== this.view.compact ||
        (this.view.compact && this.nativeLock !== locked);
    }
    if (this.nativeLock !== locked) {
      this.nativeLock = locked;
      if (locked) this.cancelDrag();
      applyLocked(this.win, locked);
    }
    // A collapsed member may have reported a new size without occupying a slot.
    if (released) this.fit(false);
    const wanted = cards && this.fitted;
    if (wanted && !this.isVisible()) {
      if (!this.grouped) this.ensureOnScreen();
      this.win.showInactive();
      this.placeOnDesktop();
      applyAlwaysOnTop(this.win, this.host.settings.get().alwaysOnTop);
      this.win.webContents.invalidate();
    } else if (!wanted && this.isVisible()) {
      this.cancelDrag();
      this.syncDesktop();
      this.win.hide();
    }
    this.updateHover();
  }

  /**
   * Brings the shown window to the front and gives it the focus. On Windows the system switches to
   * the virtual desktop of a window that becomes the foreground window — the user asked to see it
   * (tray click, shortcut, a notification, *Show overlay*). Never called on the app's own initiative.
   */
  activate(): void {
    if (!this.isVisible()) return;
    const { viaTaskbar, refused } = this.host.desktops.activate(this.win);
    applyAlwaysOnTop(this.win, this.host.settings.get().alwaysOnTop);
    const how = viaTaskbar ? ' (it was the foreground window already: via the taskbar)' : '';
    if (refused) {
      // Windows keeps the foreground where the user just was: nothing changes on this desktop.
      this.host.log.info(`[${this.logName}] Overlay on another desktop: Windows refused it the foreground${how}; it stays there`);
      return;
    }
    this.host.log.info(`[${this.logName}] Overlay on another desktop: activated it${how}`);
    // Whether Windows switched desktops, for the log (the owner's manual test, Phase 10).
    if (this.activateCheckTimer) clearTimeout(this.activateCheckTimer);
    this.activateCheckTimer = setTimeout(() => {
      this.activateCheckTimer = null;
      if (this.disposed || !this.isVisible()) return;
      this.host.log.info(`[${this.logName}] ${this.isOnThisDesktop() ? "Windows switched to the overlay's desktop" : 'Windows stayed on this desktop'}`);
    }, 1000);
  }

  // --- Virtual desktops (Phase 10) -------------------------------------------------------------------

  /** Menu → *Show on desktop*: all desktops (null) or some (Phase 11); the window goes there now. */
  setDesktops(set: DesktopSet): void {
    this.cancelDrag();
    this.updateView({ desktops: set });
    this.host.log.info(`[${this.logName}] Show on desktop → ${desktopLogName(set)}`);
    this.placeOnDesktop();
  }

  /** On several desktops: it follows the user among them (Phase 11), so the desktop switches are watched. */
  get onSeveralDesktops(): boolean {
    return (this.view.desktops?.length ?? 0) > 1;
  }

  /**
   * A desktop switch (or a change of the desktop list): a shown window of several desktops goes to the
   * new current desktop when that is one of its own, and stays where it is otherwise (Phase 11).
   */
  followDesktop(): void {
    this.cancelDrag();
    if (this.host.screenshot || this.disposed || !this.isVisible() || !this.onSeveralDesktops) return;
    this.syncDesktop(); // first adopt a Task View drag or a removed desktop
    this.placeOnDesktop();
  }

  /**
   * Puts the window on its desktops — all desktops, or some (a taskbar button, then moved to the one it
   * belongs on now). The one place that does it: at creation (also a rebuilt window), after every show,
   * after a desktop switch (several desktops) and when the setting changes. Screenshot runs never move
   * windows.
   */
  private placeOnDesktop(): void {
    if (this.host.screenshot || this.disposed || this.win.isDestroyed()) return;
    const save = this.host.desktops.place(this.win, this.view.desktops);
    if (save === undefined) return;
    if (save === null) this.host.log.info(`[${this.logName}] Its desktops are gone: the overlay is on all desktops again`);
    this.updateView({ desktops: save });
  }

  /**
   * Where the window really is wins: after the user dragged it to another desktop in Task View, or
   * removed its desktop (Windows moves its windows to a neighbour), the setting follows. Called before
   * a menu is built, before hiding, rebuilding and quitting.
   */
  syncDesktop(): void {
    if (this.host.screenshot || this.disposed || !this.isVisible()) return;
    const actual = this.host.desktops.actualDesktop(this.win, this.view.desktops);
    if (!actual) return;
    this.host.log.info(`[${this.logName}] The overlay is on ${desktopLogName(actual)} now (moved in Task View, or its desktop was removed)`);
    this.updateView({ desktops: actual });
    this.host.desktopChanged(this, actual);
  }

  setCompact(compact: boolean): void {
    this.updateView({ compact });
    this.send();
  }

  applyAlwaysOnTop(on: boolean): void {
    applyAlwaysOnTop(this.win, on);
  }

  applyScale(scale: number): void {
    this.win.webContents.setZoomFactor(scale);
    this.fit(true);
  }

  /** A new Opacity value: shown right away, although the menu opened over the overlay. */
  holdHover(): void {
    this.hover.holdUntilLeave();
    this.updateHover();
  }

  /** Custom frames send one hover signal to the header and every visible card. */
  setHovered(hovered: boolean): void {
    if (this.hovered === hovered || this.win.isDestroyed()) return;
    this.hovered = hovered;
    this.win.webContents.send('hover:changed', hovered);
  }

  private updateHover(): void {
    const custom = this.customGroup;
    const active = !this.host.screenshot && !this.disposed && this.isVisible() && this.look.hover;
    if (!active || (!custom && !this.ownHover)) this.setHovered(false);
    this.ownHover = active && !custom;
    this.hover.setActive(this.ownHover);
  }

  /** Recover only when the grab strip is unreachable on every display. */
  ensureOnScreen(): void {
    if (isReachable(this.win.getBounds())) return;
    const { x, y } = freeSpot(screen.getPrimaryDisplay().workArea, this.size, this.host.otherBounds(this));
    this.moveTo(x, y);
  }

  /** The renderer reported its content size (CSS pixels). */
  resized(width: number, height: number): void {
    this.contentSize = { width, height, compact: this.view.compact };
    // Before the first show, a restored position keeps its top-left corner.
    this.fit(this.fitted || !this.restoredPosition, this.pendingReleaseFit);
    this.pendingReleaseFit = false;
    if (!this.fitted) this.firstFit();
  }

  /** Fits the window to the content at the current size setting (CSS pixels × zoom factor = DIPs). */
  private fit(keepNearestEdge: boolean, released = false): void {
    if (!this.contentSize || this.isDragging) return;
    if (this.grouped) return this.host.fitted(this);
    const now = this.win.getBounds();
    const current = placedBounds(now, this.placement);
    const { width, height } = this.size;
    if (current.width === width && current.height === height) return;
    const area = screen.getDisplayMatching(now).workArea;
    const next = freeBounds(current, area, { width, height }, keepNearestEdge);
    const { x, y } = released ? releaseBounds(area, next, this.host.otherBounds(this)) : next;
    this.moveTo(x, y);
  }

  private firstFit(): void {
    this.readyForDisplay = true;
    this.host.fittedFirstTime(this);
  }

  /** Wires up the current window; called again for a rebuilt one (recreateWindow). */
  private attachWindowHandlers(): void {
    const { win, host } = this;
    const target = win; // events of a window that was replaced meanwhile are ignored

    // Chromium remembers a zoom level per page (userData/Preferences) and prefers it to
    // webPreferences.zoomFactor, so apply the Size setting again as soon as the page is committed.
    win.webContents.on('did-navigate', () => win.webContents.setZoomFactor(host.settings.get().scale));
    win.webContents.on('did-finish-load', () => {
      if (this.win === win && this.hovered) win.webContents.send('hover:changed', true);
    });
    win.on('show', () => this.updateHover());
    win.on('hide', () => this.updateHover());

    // Ctrl/Cmd + plus / minus / 0 and Ctrl + mouse wheel step through the Size options, so the
    // window always fits (plain page zoom would leave it cropped or with empty space).
    win.webContents.on('before-input-event', (event, input) => {
      const primary = process.platform === 'darwin' ? input.meta : input.control; // not Win+plus (Magnifier)
      if (input.type !== 'keyDown' || !primary || input.alt) return;
      const step = input.key === '+' || input.key === '=' ? 1 : input.key === '-' ? -1 : input.key === '0' ? 0 : null;
      if (step === null) return;
      event.preventDefault();
      host.setScale(step === 0 ? 1 : stepScale(host.settings.get().scale, step));
    });
    win.webContents.on('zoom-changed', (_event, direction) => {
      host.setScale(stepScale(host.settings.get().scale, direction === 'in' ? 1 : -1));
    });

    // Fallback in case the renderer never reports a size.
    if (this.firstShowTimer) clearTimeout(this.firstShowTimer);
    this.firstShowTimer = setTimeout(() => {
      if (!this.fitted && this.win === target) this.firstFit();
    }, 2500);

    // Never resize across a display boundary during the native move loop (D44).
    const motion = new CardMotion(process.platform, {
      current: () => this.win === win && !win.isDestroyed() && !this.disposed && !host.isQuitting(),
      bounds: () => win.getBounds(),
      context: () => host.dragContext(this),
      settle: (drop) => {
        // A successful grouped drop already fitted the frame in broadcast().
        if (drop && host.dropped(this) && this.grouped) return;
        if (!this.grouped && drop) this.ensureOnScreen();
        // Keep the native drop origin even if a pending fit crosses a DPI boundary.
        this.fit(!drop);
      },
      save: () => {
        const { x, y } = win.getBounds();
        if (this.view.position?.x !== x || this.view.position.y !== y) this.updateView({ position: { x, y } });
      },
    });
    this.motion = motion;
    win.on('will-move', () => {
      this.pendingReleaseFit = false;
      motion.willMove();
    });
    win.on('moved', () => motion.moved());
    win.on('move', () => {
      if (process.platform !== 'linux' || host.desktops.support === 'wayland' || win.isDestroyed()) return motion.move();
      const p = screen.getCursorScreenPoint();
      const b = win.getBounds();
      motion.move(p.x >= b.x && p.x < b.x + b.width && p.y >= b.y && p.y < b.y + b.height);
    });
    win.on('hide', () => motion.cancel());

    // Right-clicking the drag area on Windows opens the native system menu; show ours instead.
    win.on('system-context-menu', (event) => {
      event.preventDefault();
      if (this.interactive) host.showMenu(this);
    });

    // Alt+F4 & co.: main.ts closes this window while another one is open, else hides it (a
    // window-less tray app would have nothing to show).
    win.on('close', (event) => {
      if (host.isQuitting()) return;
      event.preventDefault();
      host.requestClose(this);
    });

    // The page's renderer process died (crash, out of memory, killed): a transparent window then
    // shows nothing at all, and Electron doesn't reload by itself.
    win.webContents.on('render-process-gone', (_event, details) => {
      if (this.win !== target || host.isQuitting() || isCleanExit(details)) return;
      motion.cancel();
      host.log.error(describeProcessGone(`Overlay renderer [${this.logName}]`, details));
      if (!this.reloadBudget.take()) {
        host.log.error('The overlay page keeps crashing; not reloading it again (quit and start the app)');
        return;
      }
      host.log.info('Reloading the overlay page');
      win.webContents.reload();
    });
    win.webContents.on('unresponsive', () => host.log.warn(`[${this.logName}] The overlay page stopped responding`));
    win.webContents.on('responsive', () => host.log.info(`[${this.logName}] The overlay page responds again`));
  }

  /**
   * Replaces the window with a new one at the same place, shown if the old one was: after the GPU
   * process died (a transparent window can stay blank afterwards; hide/show doesn't repaint it) and
   * from the blank-overlay watchdog. For the window this is what a restart does, without restarting
   * the app (D60).
   */
  recreateWindow(reason: string): void {
    if (this.host.isQuitting() || this.host.screenshot || this.disposed || this.win.isDestroyed()) return;
    this.host.log.warn(`[${this.logName}] Rebuilding the overlay window: ${reason}`);
    this.syncDesktop(); // the new window goes to the desktop the old one is on
    const old = this.win;
    const bounds = old.getBounds();
    this.nativeLock = undefined;
    this.hovered = false;
    this.motion.stop();
    this.placement = undefined;
    if (this.blankTimer) clearTimeout(this.blankTimer);
    this.hover.setActive(false);
    old.removeAllListeners(); // destroy() skips 'close' anyway; nothing else of the old window matters now
    old.destroy();
    const created = createOverlayWindow(this.host.settings.get(), this.view.position, [], bounds);
    this.win = created.win;
    this.restoredPosition = created.restoredPosition;
    this.host.desktops.carryOver(old, this.win);
    this.placeOnDesktop();
    this.readyForDisplay = false;
    this.contentSize = null; // the new page reports its size, then the window is fitted and shown
    this.attachWindowHandlers();
    this.host.changed();
  }

  // --- Blank-overlay watchdog (D60, Windows only) ----------------------------------------------------
  // The page reports "hidden" although the window is shown and on top: Chromium has stopped drawing
  // the overlay (its occlusion tracker believes the window is covered). With the tracker off this
  // shouldn't happen; if it does, a new window gets a fresh calculation, and when that one is hidden
  // too the state is process-wide — then the app restarts itself (main.ts, at most once per 30 min).
  // macOS hides the page of a covered window by design and shows it again reliably: no watchdog there.
  pageVisibility(hidden: boolean): void {
    if (this.blankTimer) clearTimeout(this.blankTimer);
    this.blankTimer = null;
    this.blankGrace = false;
    if (!hidden || process.platform !== 'win32') return;
    this.blankTimer = setTimeout(() => this.blankCheck(), 5000);
  }

  private blankCheck(): void {
    this.blankTimer = null;
    const { host } = this;
    if (host.isQuitting() || host.screenshot || this.disposed || !this.isVisible() || !host.settings.get().alwaysOnTop || host.isScreenLocked()) return;
    // On another virtual desktop the window is cloaked, and with the occlusion tracker on
    // (--keep-occlusion) Chromium hides its page there by design (Phase 10). Look again later; once the
    // user is on its desktop the page has one more round to show before it counts as blank.
    const here = this.isOnThisDesktop();
    if (!here || this.blankGrace) {
      this.blankGrace = !here;
      this.blankTimer = setTimeout(() => this.blankCheck(), 5000);
      return;
    }
    host.log.error(`[${this.logName}] The overlay page is hidden while its window is shown: Chromium stopped drawing the overlay`);
    if (Date.now() - this.lastBlankRebuild < 60_000) {
      host.blankAfterRebuild();
      return;
    }
    this.lastBlankRebuild = Date.now();
    this.recreateWindow('the page is hidden while the window is shown');
  }

  // --- Ending ----------------------------------------------------------------------------------------

  /** Stops polling and watching (quit, close). */
  stop(): void {
    this.stopWatchingCredentials();
    this.stopWatchingLogs();
    this.motion.stop(!this.disposed && !this.win.isDestroyed());
    for (const timer of [this.firstShowTimer, this.blankTimer, this.activateCheckTimer]) if (timer) clearTimeout(timer);
    if (this.signInTimer) clearInterval(this.signInTimer);
    this.signInTimer = null;
    this.hover.setActive(false);
    this.service.stop();
  }

  /** Closes the window for good and stops its account's polling (the user closed it, Phase 7). */
  dispose(): void {
    this.disposed = true;
    this.stop();
    this.service.removeAllListeners(); // a request still running ends unseen
    if (!this.win.isDestroyed()) {
      this.win.removeAllListeners();
      this.win.destroy();
    }
  }
}
