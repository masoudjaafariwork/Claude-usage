// Several Claude Code accounts, one config folder each (Claude Code's CLAUDE_CONFIG_DIR): where a
// folder keeps its sign-in and account file, how folders compare, the key of an account's own state
// files, the menu labels and the --claude-config-dir option. Claude Code's rules were read in its
// code (2.1.283). Every account is a folder of its own: the app never shows Claude Code's own
// sign-in on the computer (`~/.claude`, D104). Pure module (Node only).
import { createHash } from 'node:crypto';
import { posix, win32 } from 'node:path';
import { shortenEmail } from '../shared/format';

/** Where one Claude Code sign-in lives. Everything here is only ever read (D3). */
export interface ClaudeCodeLocation {
  /** Claude Code's config folder: holds `.credentials.json` (Windows / Linux). */
  dir: string;
  /** Claude Code's `.claude.json` (the account, no secrets), inside the config folder. */
  accountFile: string;
  /** macOS Keychain service that holds the sign-in. */
  keychainService: string;
}

const KEYCHAIN_SERVICE = 'Claude Code-credentials';
/** Most folders kept in the settings (the oldest goes first). */
export const MAX_FOLDERS = 20;
/** Longest folder shown in a menu label; longer ones lose their middle. */
const MAX_FOLDER_LABEL = 60;
const MAX_EMAIL_LABEL = 40;
const ARG = '--claude-config-dir=';

const pathFor = (platform: NodeJS.Platform) => (platform === 'win32' ? win32 : posix);

/**
 * Where the sign-in of an account (its config folder) lives. With a config folder, Claude Code keeps
 * `.claude.json` inside it and names its Keychain item after a hash of the folder string exactly as
 * it got it.
 */
export function claudeCodeLocation(dir: string, platform: NodeJS.Platform): ClaudeCodeLocation {
  const hash = createHash('sha256').update(dir.normalize('NFC')).digest('hex').slice(0, 8);
  return { dir, accountFile: pathFor(platform).join(dir, '.claude.json'), keychainService: `${KEYCHAIN_SERVICE}-${hash}` };
}

/**
 * Claude Code's own folder, `~/.claude` (with `~/.claude.json`): the sign-in of the computer's
 * Claude Code — VS Code and the terminals. Never an account of the app (D104): it keeps its own.
 */
export function isClaudeCodeOwnFolder(dir: string, home: string, platform: NodeJS.Platform): boolean {
  return sameFolder(dir, pathFor(platform).join(home, '.claude'), platform);
}

/** Absolute, without trailing separators (a root keeps its own). */
export function normalizeFolder(dir: string, platform: NodeJS.Platform, cwd?: string): string {
  const path = pathFor(platform);
  const resolved = cwd ? path.resolve(cwd, dir) : path.resolve(dir);
  const root = path.parse(resolved).root;
  let end = resolved.length;
  while (end > root.length && (resolved[end - 1] === path.sep || resolved[end - 1] === '/')) end--;
  return resolved.slice(0, end);
}

/** Folder names ignore case on Windows and (by default) on macOS. */
function comparable(dir: string, platform: NodeJS.Platform): string {
  const normal = normalizeFolder(dir, platform);
  return platform === 'win32' || platform === 'darwin' ? normal.toLowerCase() : normal;
}

export function sameFolder(a: string, b: string, platform: NodeJS.Platform): boolean {
  return comparable(a, platform) === comparable(b, platform);
}

/**
 * Name of an account's own state folder (`userData/accounts/<key>`: cached snapshot, pace history,
 * notification records).
 */
export function accountStateKey(dir: string, platform: NodeJS.Platform): string {
  return createHash('sha256').update(comparable(dir, platform)).digest('hex').slice(0, 12);
}

/** The account `dir` names and the folder list after choosing it: a known folder is used as stored, a new one is added. */
export function chooseFolder(dirs: readonly string[], dir: string, platform: NodeJS.Platform): { claudeCodeDirs: string[]; account: string } {
  const known = dirs.find((d) => sameFolder(d, dir, platform));
  if (known !== undefined) return { claudeCodeDirs: [...dirs], account: known };
  return { claudeCodeDirs: [...dirs, dir].slice(-MAX_FOLDERS), account: dir };
}

/**
 * Where *Add account (sign in)…* keeps a new account (Phase 8): `~/.claude-account-1`, `-2`, … —
 * next to Claude Code's own `~/.claude`, the first number that is neither on disk nor in the list.
 * The app picks it so adding an account is one click (owner's choice, 2026-09-28); the folder is
 * that account's CLAUDE_CONFIG_DIR from then on.
 */
export function nextAccountFolder(home: string, dirs: readonly string[], platform: NodeJS.Platform, exists: (dir: string) => boolean): string {
  const path = pathFor(platform);
  for (let n = 1; ; n++) {
    const dir = path.join(home, `.claude-account-${n}`);
    if (!exists(dir) && !dirs.some((d) => sameFolder(d, dir, platform))) return dir;
  }
}

/** `~` for the home folder, and a middle cut for paths longer than `max` characters. */
export function folderLabel(dir: string, home: string, platform: NodeJS.Platform, max = MAX_FOLDER_LABEL): string {
  const path = pathFor(platform);
  const inHome = sameFolder(dir, home, platform) || comparable(dir, platform).startsWith(comparable(home, platform) + path.sep.toLowerCase());
  const shown = inHome ? `~${normalizeFolder(dir, platform).slice(normalizeFolder(home, platform).length)}` : dir;
  const chars = Array.from(shown);
  if (chars.length <= max) return shown;
  const half = Math.floor((max - 1) / 2);
  return `${chars.slice(0, half).join('')}…${chars.slice(chars.length - (max - 1 - half)).join('')}`;
}

export interface AccountMenuEntry {
  /** The account's config folder. */
  dir: string;
  label: string;
  /** The account of the window whose menu this is. */
  selected: boolean;
  /** The account has an overlay window of its own (Phase 7). */
  hasWindow: boolean;
}

export interface AccountMenuInput {
  /** The accounts' config folders. */
  dirs: readonly string[];
  /** The account of the window whose menu this is (null: a window without an account). */
  selected: string | null;
  /** The accounts that have a window (null: a window without an account). */
  windows: ReadonlyArray<string | null>;
  /** E-mail per folder, when known. */
  emailOf(dir: string): string | null;
  /** False while *Show account* is off (e.g. screen sharing): folders only. */
  showEmail: boolean;
  home: string;
  platform: NodeJS.Platform;
}

/** The radio items of menu → *Claude Code account*: "ada@example.com — ~\.claude-account-1". */
export function accountMenuEntries(input: AccountMenuInput): AccountMenuEntry[] {
  const label = (dir: string) => {
    const email = input.showEmail ? input.emailOf(dir) : null;
    const folder = folderLabel(dir, input.home, input.platform);
    return email ? `${shortenEmail(email, MAX_EMAIL_LABEL)} — ${folder}` : folder;
  };
  return input.dirs.map((dir) => ({ dir, label: label(dir), selected: dir === input.selected, hasWindow: input.windows.includes(dir) }));
}

/**
 * A short name for an account where space is tight (tray tooltip, notifications, with several
 * windows open): its e-mail, or its folder while *Show account* is off or the e-mail is unknown.
 * A window without an account says so.
 */
export function accountShortLabel(dir: string | null, email: string | null, showEmail: boolean, home: string, platform: NodeJS.Platform): string {
  if (dir === null) return 'not signed in';
  if (showEmail && email) return shortenEmail(email, 28);
  return folderLabel(dir, home, platform, 28);
}

/** How the log names an account: no folder paths (they can hold user names), just a short key. */
export function accountLogName(dir: string | null, platform: NodeJS.Platform): string {
  return dir === null ? 'no account' : `folder ${accountStateKey(dir, platform).slice(0, 6)}`;
}

/**
 * `--claude-config-dir=<folder>` among command-line arguments (Chromium may add its own switches):
 * undefined when absent or empty, else the folder, resolved against `cwd`.
 */
export function configDirArg(argv: readonly string[], cwd: string, platform: NodeJS.Platform): string | undefined {
  const arg = argv.findLast((a) => a.startsWith(ARG));
  const value = arg?.slice(ARG.length).trim().replace(/^"(.*)"$/, '$1');
  if (!value) return undefined;
  return normalizeFolder(value, platform, cwd);
}
