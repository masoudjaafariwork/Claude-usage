// Types shared by the main process, preload script and renderer.
// Keep this file type-only: no runtime values, so every bundle can import it freely.

export type Severity = 'normal' | 'warning' | 'critical';

/**
 * Whose limits a window shows (Phase 12): a Claude plan (through Claude Code / Claude Desktop) or a
 * ChatGPT plan (through the user's own Codex — the plan's Codex / agentic allowance).
 */
export type Provider = 'claude' | 'codex';

/**
 * Where usage data comes from: Claude Code's token, Claude Desktop's usage history (no sign-in),
 * the user's own Codex (its app server, Phase 12), or the limits Codex wrote into its session logs.
 */
export type SourceId = 'claude-code' | 'claude-desktop' | 'codex' | 'codex-logs';
/** 'auto' tries the provider's sources in order (Claude Code, then Claude Desktop; Codex, then its logs). */
export type SourceMode = 'auto' | SourceId;
/** The source modes of Claude windows (menu → Source). */
export type ClaudeSourceMode = 'auto' | 'claude-code' | 'claude-desktop';
/** The source modes of ChatGPT windows (menu → Source → ChatGPT). */
export type CodexSourceMode = 'auto' | 'codex' | 'codex-logs';

/** One usage limit as shown in Claude → Settings → Usage (e.g. "Current session", "Weekly · All models"). */
export interface LimitMeter {
  /** Stable identifier, e.g. "session", "weekly_all", "weekly_scoped:fable". */
  id: string;
  group: 'session' | 'weekly' | 'other';
  label: string;
  /** Percentage used, 0–100 (may exceed 100 if the server reports it). */
  percent: number;
  severity: Severity;
  /** ISO timestamp of the next reset, or null when unknown / not started. */
  resetsAt: string | null;
  /** True for the limit that is currently the binding constraint. */
  isActive: boolean;
  /** Label in the compact pill when it isn't the default ("Session" / "Week" / the scope), e.g. "5h". */
  short?: string;
}

/** How this week's usage splits across surfaces (Claude Code, Chats, …). */
export interface BreakdownRow {
  key: string;
  label: string;
  percent: number;
}

/** Pay-as-you-go "extra usage" credits. */
export interface SpendInfo {
  enabled: boolean;
  percent: number;
  severity: Severity;
  /** Pre-formatted money strings, e.g. "£40.53". */
  used: string | null;
  limit: string | null;
}

/**
 * The account the numbers belong to: Claude Code's non-secret `.claude.json`, or what Codex says
 * about its ChatGPT sign-in (`account/read`, Phase 12).
 */
export interface AccountInfo {
  email: string | null;
  /** Display name, e.g. "Ada Lovelace". */
  name: string | null;
  /** Organization name (a ChatGPT workspace's), only when it isn't the personal default ("<email>'s Organization"). */
  organization: string | null;
}

/** ChatGPT credits (Phase 12): pay-as-you-go usage after the plan's limits. */
export interface CreditsInfo {
  /** Balance as Codex reports it (a number in a string), or null when unknown. */
  balance: string | null;
  unlimited: boolean;
}

export interface UsageSnapshot {
  /** ISO timestamp of when the data was fetched. */
  fetchedAt: string;
  /** Human-readable plan, e.g. "Max 20×", or null when unknown. */
  plan: string | null;
  /**
   * Whose usage this is. Null or missing when unknown: Claude Desktop samples of an org other than
   * Claude Code's, or snapshots cached before accounts were shown.
   */
  account?: AccountInfo | null;
  meters: LimitMeter[];
  breakdown: BreakdownRow[];
  spend: SpendInfo | null;
  /** Where the data came from. Claude Desktop samples have no reset times (and no plan). */
  source: SourceId;
  /** ChatGPT only (Phase 12): credits, shown while the account has some (or unlimited ones). */
  credits?: CreditsInfo | null;
  /** ChatGPT only: banked full resets (5-hour + weekly) the user can redeem in ChatGPT's settings. Never redeemed here. */
  bankedResets?: number | null;
  /** ChatGPT only: why included usage stopped when it isn't the plain limit (workspace credits or limits). */
  notice?: string | null;
  /**
   * ChatGPT only: the opaque account id Codex reported. Its session logs count only for this account
   * (as Claude Desktop's samples only for Claude Code's org, D51). Never shown or logged.
   */
  accountId?: string | null;
}

export type StatusKind =
  | 'loading'
  | 'ok'
  /** Nothing to read from (in Auto mode: no source is available at all). */
  | 'no-credentials'
  /** Claude Code's token has expired or was rejected. */
  | 'token-expired'
  /** Claude Desktop only: no recent sample in its usage history. */
  | 'desktop-unavailable'
  | 'rate-limited'
  | 'network-error'
  | 'error';

/**
 * Why Claude Code's sign-in can't be used (Phase 8):
 * - 'expired': the access token's time is up (Claude Code renews it itself when it runs);
 * - 'rejected': the API refused the token (401, or a 403 that says so — any other 403 is the network's, D111);
 * - 'sign-in-ended': the sign-in itself is over (its refresh token expired) — only signing in again helps;
 * - 'free-plan': the account has no plan that includes Claude Code;
 * - 'api-key': Codex is signed in with an API key, which has no plan limits (Phase 12).
 */
export type StatusReason = 'expired' | 'rejected' | 'sign-in-ended' | 'free-plan' | 'api-key';

export interface Status {
  kind: StatusKind;
  /** Short human-readable detail for non-ok states. */
  message?: string;
  /** For 'token-expired' and 'no-credentials': why (Phase 8). */
  reason?: StatusReason;
  /** ISO timestamp of the next automatic attempt, when one is scheduled. */
  nextAttemptAt?: string;
}

/**
 * The user's own Claude Code as it concerns this window's account (Phase 8): the overlay signs in
 * and renews only through it, never on its own (D3, D28).
 */
export interface ClaudeCodeView {
  /** A Claude Code the overlay can run was found; false → the card offers to install it. */
  installed: boolean;
  /** Claude Code runs its local `/usage` command in the background, which renews its own sign-in. */
  renewing: boolean;
  /**
   * The last renewal couldn't reach Anthropic (offline, a VPN or network change, no answer in time):
   * nothing is known about the sign-in, so the card says "can't reach" instead of asking to sign in,
   * and the next try comes within minutes (D111).
   */
  unreachable: boolean;
  /** The sign-in itself is gone (renewing can't help): the card asks to sign in again. */
  signInEnded: boolean;
  /** A sign-in terminal was opened for this account and the overlay is waiting for its result. */
  signingIn: boolean;
}

/**
 * The user's own Codex as it concerns a ChatGPT window (Phase 12): the overlay reads the limits and
 * signs in only through it — it never sees a ChatGPT token.
 */
export interface CodexView {
  /** A Codex the overlay can run was found (command-line tool, desktop app or editor extension); false → *Get Codex*. */
  installed: boolean;
  /** Codex's ChatGPT sign-in is open in the browser for this account; the overlay waits for it. */
  signingIn: boolean;
}

/** Settings the renderer needs to know about. */
export interface ViewSettings {
  compact: boolean;
  opacity: number;
  /** Meter ids left out of the compact pill (the session ring always shows). */
  compactHidden: string[];
  /** Click-through mode: the overlay can't be clicked (shows a lock instead of its buttons). */
  locked: boolean;
  /** Label of the working lock/unlock shortcut, e.g. "Ctrl+Alt+Shift+U"; null when there is none. */
  unlockShortcut: string | null;
  /** Show whose usage it is (e-mail) in both views; off e.g. for screen sharing. */
  showAccount: boolean;
}

export interface AppState {
  /** Last successfully fetched data. Kept (and shown as stale) when later fetches fail. */
  snapshot: UsageSnapshot | null;
  status: Status;
  refreshing: boolean;
  view: ViewSettings;
  /** Claude or ChatGPT (Phase 12): title, accent colour, texts and actions follow it. */
  provider: Provider;
  /** The window's source mode (Claude's or ChatGPT's setting, by provider). */
  sourceMode: SourceMode;
  /**
   * The Claude Code account this window shows, read from its `.claude.json` now. Shown while there
   * is no snapshot yet; a snapshot's own account wins otherwise (D41).
   */
  selectedAccount: AccountInfo | null;
  /**
   * The window has no account yet (D104): the card asks to sign in to Claude or to ChatGPT, each into
   * a folder of the app's own. The app never shows Claude Code's or Codex's own sign-in.
   */
  noAccount: boolean;
  /** Sign-in through Claude Code: install / sign in / renewing (Phase 8). Claude windows (and a window without an account). */
  claudeCode: ClaudeCodeView;
  /** Sign-in through Codex (Phase 12). ChatGPT windows (and a window without an account). */
  codex: CodexView;
  /**
   * More than one overlay window is open (one per account, Phase 7): this one can be closed on its
   * own, so it shows a close button. The last window can only be hidden.
   */
  canClose: boolean;
  /**
   * An update waits for the user (its menu item is at the top of the menu, D47): the ⋯ button, the
   * compact pill's expand button, the lock badge and the tray icon show a coral dot (D56).
   */
  updateReady: boolean;
  /**
   * "At this pace" forecast: meter id → ISO time when the limit reaches 100 %, only for limits
   * that would hit it before their reset (and only while the data is fresh).
   */
  forecast: Record<string, string>;
}

/** API exposed to the renderer by the preload script as `window.overlay`. */
export interface OverlayApi {
  getState(): Promise<AppState>;
  onState(listener: (state: AppState) => void): () => void;
  /** The cursor entered or left a see-through overlay: it is shown fully opaque meanwhile (D57). */
  onHover(listener: (hovered: boolean) => void): () => void;
  refresh(): void;
  setCompact(compact: boolean): void;
  /** Ask the main process to fit the window to the rendered content (CSS pixels). */
  resize(width: number, height: number): void;
  showMenu(): void;
  /** Close this window (only while another one is open; one window per account, Phase 7). */
  closeWindow(): void;
  /** Open the user's Claude Code (VS Code or a terminal) so it renews its own sign-in. */
  openClaudeCode(): void;
  /**
   * Sign this account in: Claude — through Claude Code (`claude auth login` in a terminal, the browser
   * does the rest); ChatGPT — through Codex's own ChatGPT sign-in in the browser (Phase 12).
   */
  signIn(): void;
  /** Install Claude Code with Anthropic's installer (after a confirmation), then sign in. */
  installClaudeCode(): void;
  /** No Codex on this computer: explains and opens OpenAI's Codex page (Phase 12). */
  getCodex(): void;
  /** A window without an account: sign in to a new ChatGPT account through Codex, shown in this window (D104). */
  signInChatGpt(): void;
  /** Whether the page is hidden (Page Visibility API): hidden while the window is shown means Chromium stopped drawing it (D60). */
  pageVisibility(hidden: boolean): void;
}

/**
 * The desktop picker (Windows, Phase 11): a row per overlay window (its account), a column for
 * *All desktops* and one per virtual desktop. Unlike a menu it stays open while the user ticks.
 */
export interface DesktopPickerState {
  /** 'all' first, then every desktop in Task View order (key = its GUID). */
  columns: Array<{ key: string; label: string; current: boolean }>;
  /** One per overlay window; `cells` in the order of `columns`. */
  rows: Array<{ key: string; label: string; cells: Array<{ checked: boolean; enabled: boolean }> }>;
  /** A line under the grid (how to add a desktop while there is only one), or null. */
  hint: string | null;
  /** The window whose menu opened the picker (its row is marked), or null. */
  focus: string | null;
}

/**
 * The tray card (D108): while the cursor is on the tray icon (Windows, macOS), a small panel next to
 * it lists every overlay window's account with what it has used — a row per limit.
 */
export interface TrayCardState {
  accounts: TrayCardAccount[];
  /** An update waits (the coral dot on the tray icon, D56): a line says where to get it. */
  updateReady: boolean;
}

export interface TrayCardAccount {
  provider: Provider;
  /** E-mail, or the folder while *Show account* is off; null for a window without an account (D104). */
  name: string | null;
  /** Human-readable plan ("Max 20×", "Pro"), when known. */
  plan: string | null;
  meters: TrayCardMeter[];
  /** What keeps the numbers from being fresh, in a few words ("Sign-in expired"); null when they are. */
  status: string | null;
  /** How the status line is coloured: just information (loading, renewing) or a problem. */
  tone: 'info' | 'warning' | 'error';
  /** The numbers are old (drawn faded): when they were fetched (ISO); null when fresh or none. */
  staleSince: string | null;
}

export interface TrayCardMeter {
  id: string;
  label: string;
  percent: number;
  severity: Severity;
  /** ISO time of the next reset, or null (no reset time, e.g. extra usage). */
  resetsAt: string | null;
  /** Shown instead of the reset time, e.g. extra usage's "£40.53 of £100". */
  detail: string | null;
}

/**
 * How big the tray card may get (CSS pixels): capped, and never more than its display's work area at
 * the Size setting, so it stays on a small screen whole — what doesn't fit scrolls.
 */
export interface TrayCardLimits {
  maxWidth: number;
  maxHeight: number;
}

/** API exposed to the tray card's page by its preload script as `window.trayCard`. */
export interface TrayCardApi {
  onState(listener: (state: TrayCardState, limits: TrayCardLimits) => void): () => void;
  /** The page's content size (CSS pixels), to fit the window. */
  resize(width: number, height: number): void;
}

/** How a group packs its windows (Phase 14): one under another, or side by side. */
export type GroupLayout = 'vertical' | 'horizontal';
export type GroupAccent = 'default' | 'teal' | 'blue' | 'violet' | 'rose' | 'amber';
export type CustomGroupLayout = GroupLayout | 'grid';

// A custom group has a display name and may contain several providers.
export type GroupFrameState = (
  | { mode: 'auto'; provider: Provider; layout: GroupLayout }
  | { mode: 'custom'; name: string; layout: CustomGroupLayout; accent: GroupAccent; collapsed: boolean }
) & {
  /** How many windows are packed in it. */
  count: number;
  /** Menu → Opacity, as for the cards. */
  opacity: number;
  /** Click-through: nothing on the frame can be clicked. */
  locked: boolean;
};

/** Only text crosses the editor bridge. Main owns the operation and its target. */
export interface GroupEditorApi {
  onOpen(listener: (name: string | null) => void): void;
  onError(listener: (message: string) => void): void;
  submit(name: string): void;
  cancel(): void;
}

/** API exposed to a group frame's page by its preload script as `window.groupFrame`. */
export interface GroupFrameApi {
  onState(listener: (state: GroupFrameState) => void): () => void;
  /** The cursor entered or left a see-through frame (D57). */
  onHover(listener: (hovered: boolean) => void): () => void;
  /** Opens the group's menu (layout, ungroup). */
  showMenu(): void;
}

/** API exposed to the desktop picker's page by its preload script as `window.picker`. */
export interface DesktopPickerApi {
  onState(listener: (state: DesktopPickerState) => void): () => void;
  /** Ticks or unticks a checkbox: `row` a window's key, `column` 'all' or a desktop's GUID. */
  pick(row: string, column: string): void;
  /** The page's content size (CSS pixels), to fit the window. */
  resize(width: number, height: number): void;
  close(): void;
}
