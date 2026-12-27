// Persistent user settings (JSON file in Electron's userData directory).
// Pure module (Node fs only) so sanitizing can be unit-tested.
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import type { ClaudeSourceMode, CodexSourceMode } from '../shared/types';
import { MAX_FOLDERS } from './claude-accounts';
import { MAX_CODEX_HOMES, isCodexKey } from './codex-accounts';
import { defaultGroups, sanitizeGroups, type GroupsSettings } from './group-core';
import { knownAccountKeys, sanitizeCustomGroups, type CustomGroup, type GroupMode } from './group-membership';
import { NOTIFY_THRESHOLDS } from './notifications-core';
import { DEFAULT_SHORTCUTS, isValidShortcut } from './shortcuts-core';
import { sanitizeDesktopSet, type DesktopSet } from './virtual-desktops-core';
import { sanitizePosition } from './window-core';

/** Overlay colours: 'system' follows the OS light/dark setting. */
export type ThemeSetting = 'system' | 'dark' | 'light';

/** One overlay window (Phase 7): the account it shows, where it is, how it looks. */
export interface WindowSettings {
  /**
   * The account shown: a Claude Code account — its config folder (one of `claudeCodeDirs`) — or a
   * ChatGPT account (Phase 12): `codex:<folder>` (one of `codexHomes`). Null: no account yet — the
   * card asks to sign in (D104; before that, null was Claude Code's own sign-in, which the app no
   * longer shows).
   */
  account: string | null;
  /** Top-left corner in screen DIPs; null = the first free spot at the top of the primary display. */
  position: { x: number; y: number } | null;
  compact: boolean;
  /** The virtual desktops it is shown on (Phases 10, 11); null = all desktops. */
  desktops: DesktopSet;
}

export interface Settings {
  /**
   * The open overlay windows, one per account (never two for the same one); the first is the main
   * window, which the tray menu and --claude-config-dir switch. Always at least one.
   */
  windows: WindowSettings[];
  /** Selects a grouping policy without changing either saved configuration. */
  groupMode: GroupMode;
  /** Named groups and their assignments, retained in every mode (Phase 15). */
  customGroups: CustomGroup[];
  /**
   * Auto groups (Phase 14): per company, every window of it packed into one frame (stacked or side by
   * side) that moves as one — the default, from two windows on (D122); `on: false` = its windows are
   * placed freely, each on its own.
   */
  groups: GroupsSettings;
  /** Weekly meter ids (e.g. "weekly_all", "weekly_scoped:fable") hidden from the compact pill. */
  compactHidden: string[];
  /** Show whose usage it is (the account's e-mail) in both views. */
  showAccount: boolean;
  alwaysOnTop: boolean;
  /** Overlay opacity, 0.3–1. */
  opacity: number;
  refreshIntervalSec: number;
  /** Start with the OS. Mirrors the OS login item; reconciled with it on startup (login-item-core.ts). */
  launchAtLogin: boolean;
  /** Where a Claude window's usage comes from; 'auto' = Claude Code, then Claude Desktop. */
  source: ClaudeSourceMode;
  /** Where a ChatGPT window's usage comes from (Phase 12); 'auto' = Codex, then Codex's session logs. */
  codexSource: CodexSourceMode;
  /** The Claude accounts: one Claude Code config folder (CLAUDE_CONFIG_DIR) each. */
  claudeCodeDirs: string[];
  /** The ChatGPT accounts: one Codex folder (CODEX_HOME) each (Phase 12). */
  codexHomes: string[];
  /** Click-through: the overlay ignores the mouse. Unlocked from the tray menu or the lock shortcut. */
  locked: boolean;
  /** Zoom factor of the overlay, one of SCALE_OPTIONS. */
  scale: number;
  theme: ThemeSetting;
  /** Usage levels (%) that show a notification, a subset of NOTIFY_THRESHOLDS. */
  notifyAt: number[];
  /** Also notify when a limit that reached one of those levels resets. */
  notifyReset: boolean;
  shortcutsEnabled: boolean;
  /** Global shortcuts as Electron accelerators (hand-editable in settings.json). */
  toggleShortcut: string;
  lockShortcut: string;
  /** Let Claude Code renew an expired sign-in in the background (Phase 8, claude-code-renewal.ts). */
  autoRenew: boolean;
  /**
   * Accounts whose background renewal stopped because Claude Code answered unexpectedly, with that
   * Claude Code's version: tried again only with another version or after the switch is turned on again.
   */
  renewStopped: RenewStop[];
}

export interface RenewStop {
  /** The account's config folder. */
  account: string;
  claudeVersion: string;
}

export const DEFAULT_WINDOW: Readonly<WindowSettings> = { account: null, position: null, compact: false, desktops: null };

export const DEFAULT_SETTINGS: Readonly<Settings> = {
  windows: [{ ...DEFAULT_WINDOW }],
  groupMode: 'auto',
  customGroups: [],
  groups: defaultGroups(),
  compactHidden: [],
  showAccount: true,
  alwaysOnTop: true,
  opacity: 1,
  refreshIntervalSec: 180,
  launchAtLogin: false,
  source: 'auto',
  codexSource: 'auto',
  claudeCodeDirs: [],
  codexHomes: [],
  locked: false,
  scale: 1,
  theme: 'dark',
  notifyAt: [...NOTIFY_THRESHOLDS],
  notifyReset: true,
  shortcutsEnabled: true,
  toggleShortcut: DEFAULT_SHORTCUTS.toggle,
  lockShortcut: DEFAULT_SHORTCUTS.lock,
  autoRenew: true,
  renewStopped: [],
};

export const SOURCE_MODES: readonly ClaudeSourceMode[] = ['auto', 'claude-code', 'claude-desktop'];
export const CODEX_SOURCE_MODES: readonly CodexSourceMode[] = ['auto', 'codex', 'codex-logs'];

export const REFRESH_INTERVAL_OPTIONS_SEC = [60, 120, 180, 300, 600] as const;
export const OPACITY_OPTIONS = [1, 0.9, 0.8, 0.7, 0.6, 0.5] as const;
export const SCALE_OPTIONS = [0.9, 1, 1.15, 1.3, 1.5] as const;
export const THEMES: readonly ThemeSetting[] = ['system', 'dark', 'light'];

/** The next size up (+1) or down (-1) from `current`, staying within SCALE_OPTIONS. */
export function stepScale(current: number, step: 1 | -1): number {
  const index = SCALE_OPTIONS.findIndex((option) => option === current);
  const next = Math.min(SCALE_OPTIONS.length - 1, Math.max(0, (index < 0 ? SCALE_OPTIONS.indexOf(1) : index) + step));
  return SCALE_OPTIONS[next] ?? 1;
}
const MIN_REFRESH_SEC = 60;
const MAX_REFRESH_SEC = 3600;

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Unique, non-empty strings up to `maxLength` characters, at most `maxCount`; anything else is dropped. */
function sanitizeStringList(v: unknown, maxLength = 100, maxCount = 50): string[] {
  if (!Array.isArray(v)) return [];
  const items = v.filter((item): item is string => typeof item === 'string' && item.trim().length > 0 && item.length <= maxLength);
  return [...new Set(items)].slice(0, maxCount);
}

/**
 * The window list: entries whose account is one of the folders, one per account, and at most one
 * without an account. Settings from before Phase 7 had one window — `position`, `compact` and the
 * selected folder `claudeCodeDir` — and become its entry; windows from before Phase 10 are on all
 * desktops, and 1.5.0's one desktop (`desktop`) becomes a set of one (Phase 11).
 */
function sanitizeWindows(r: Record<string, unknown>, known: ReadonlySet<string>): WindowSettings[] {
  const list = Array.isArray(r.windows) ? r.windows : [{ account: r.claudeCodeDir, position: r.position, compact: r.compact }];
  const windows: WindowSettings[] = [];
  for (const item of list) {
    const w = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
    // An entry whose folder was removed (or never valid) has no account any more — so has a window of
    // Claude Code's or Codex's own sign-in from before D104 (null, `codex:default`).
    const account = typeof w.account === 'string' && known.has(w.account) ? w.account : null;
    if (windows.some((entry) => entry.account === account)) continue;
    windows.push({
      account,
      position: sanitizePosition(w.position),
      compact: typeof w.compact === 'boolean' ? w.compact : DEFAULT_WINDOW.compact,
      desktops: sanitizeDesktopSet(w.desktops !== undefined ? w.desktops : [w.desktop]),
    });
  }
  return windows.length > 0 ? windows : [{ ...DEFAULT_WINDOW }];
}

/** Entries of accounts that still exist, one per account. */
function sanitizeRenewStopped(v: unknown, dirs: readonly string[]): RenewStop[] {
  if (!Array.isArray(v)) return [];
  const stops: RenewStop[] = [];
  for (const item of v) {
    const s = (typeof item === 'object' && item !== null ? item : {}) as Record<string, unknown>;
    const account = typeof s.account === 'string' && dirs.includes(s.account) ? s.account : undefined;
    if (account === undefined || typeof s.claudeVersion !== 'string' || s.claudeVersion.length > 40) continue;
    if (!stops.some((known) => known.account === account)) stops.push({ account, claudeVersion: s.claudeVersion });
  }
  return stops;
}

export function sanitizeSettings(raw: unknown): Settings {
  const r = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
  const claudeCodeDirs = sanitizeStringList(r.claudeCodeDirs, 1024, MAX_FOLDERS);
  const codexHomes = sanitizeStringList(r.codexHomes, 1024, MAX_CODEX_HOMES).filter((dir) => !isCodexKey(dir));
  const known = knownAccountKeys({ claudeCodeDirs, codexHomes });
  return {
    windows: sanitizeWindows(r, known),
    groupMode: r.groupMode === 'free' || r.groupMode === 'custom' ? r.groupMode : 'auto',
    customGroups: sanitizeCustomGroups(r.customGroups, known),
    groups: sanitizeGroups(r.groups),
    compactHidden: sanitizeStringList(r.compactHidden),
    showAccount: typeof r.showAccount === 'boolean' ? r.showAccount : DEFAULT_SETTINGS.showAccount,
    alwaysOnTop: typeof r.alwaysOnTop === 'boolean' ? r.alwaysOnTop : DEFAULT_SETTINGS.alwaysOnTop,
    opacity: isFiniteNumber(r.opacity) ? Math.min(1, Math.max(0.3, r.opacity)) : DEFAULT_SETTINGS.opacity,
    refreshIntervalSec: isFiniteNumber(r.refreshIntervalSec)
      ? Math.min(MAX_REFRESH_SEC, Math.max(MIN_REFRESH_SEC, Math.round(r.refreshIntervalSec)))
      : DEFAULT_SETTINGS.refreshIntervalSec,
    launchAtLogin: typeof r.launchAtLogin === 'boolean' ? r.launchAtLogin : DEFAULT_SETTINGS.launchAtLogin,
    source: SOURCE_MODES.includes(r.source as ClaudeSourceMode) ? (r.source as ClaudeSourceMode) : DEFAULT_SETTINGS.source,
    codexSource: CODEX_SOURCE_MODES.includes(r.codexSource as CodexSourceMode) ? (r.codexSource as CodexSourceMode) : DEFAULT_SETTINGS.codexSource,
    claudeCodeDirs,
    codexHomes,
    locked: typeof r.locked === 'boolean' ? r.locked : DEFAULT_SETTINGS.locked,
    scale: SCALE_OPTIONS.find((option) => option === r.scale) ?? DEFAULT_SETTINGS.scale,
    theme: THEMES.includes(r.theme as ThemeSetting) ? (r.theme as ThemeSetting) : DEFAULT_SETTINGS.theme,
    notifyAt: Array.isArray(r.notifyAt)
      ? NOTIFY_THRESHOLDS.filter((t) => (r.notifyAt as unknown[]).includes(t))
      : [...DEFAULT_SETTINGS.notifyAt],
    notifyReset: typeof r.notifyReset === 'boolean' ? r.notifyReset : DEFAULT_SETTINGS.notifyReset,
    shortcutsEnabled: typeof r.shortcutsEnabled === 'boolean' ? r.shortcutsEnabled : DEFAULT_SETTINGS.shortcutsEnabled,
    toggleShortcut: isValidShortcut(r.toggleShortcut) ? r.toggleShortcut : DEFAULT_SETTINGS.toggleShortcut,
    lockShortcut: isValidShortcut(r.lockShortcut) ? r.lockShortcut : DEFAULT_SETTINGS.lockShortcut,
    autoRenew: typeof r.autoRenew === 'boolean' ? r.autoRenew : DEFAULT_SETTINGS.autoRenew,
    renewStopped: sanitizeRenewStopped(r.renewStopped, claudeCodeDirs),
  };
}

/** Writes JSON atomically (temp file + rename) so a crash never leaves a half-written file. */
export function writeJsonAtomic(file: string, value: unknown, indent = 2): void {
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  writeFileSync(tmp, JSON.stringify(value, null, indent), 'utf8');
  renameSync(tmp, file);
}

export function readJson(file: string): unknown {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return undefined;
  }
}

export class SettingsStore {
  private data: Settings;
  private saveTimer: NodeJS.Timeout | null = null;
  private readonly file: string | null;

  /** A null file starts with clean in-memory defaults. Screenshots can also read a file without saving. */
  constructor(file: string | null, persist = true) {
    this.file = persist ? file : null;
    this.data = sanitizeSettings(file === null ? undefined : readJson(file));
  }

  get(): Readonly<Settings> {
    return this.data;
  }

  update(patch: Partial<Settings>): Readonly<Settings> {
    this.data = sanitizeSettings({ ...this.data, ...patch });
    if (this.file !== null) {
      if (this.saveTimer) clearTimeout(this.saveTimer);
      this.saveTimer = setTimeout(() => this.flush(), 400);
    }
    return this.data;
  }

  /** Writes pending changes immediately (call on quit). */
  flush(): void {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = null;
    if (this.file === null) return;
    try {
      writeJsonAtomic(this.file, this.data);
    } catch (err) {
      console.error('Failed to save settings:', err);
    }
  }
}
