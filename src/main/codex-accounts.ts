// ChatGPT accounts through the user's own Codex (Phase 12): one Codex home folder (CODEX_HOME) per
// account, how a window's account key names one, where Codex keeps its session logs, and where the
// user's Codex binary is. The app never reads Codex's sign-in (`auth.json`): Codex itself reads, uses
// and renews it when the overlay runs it (codex-app-server.ts). Pure module (Node only).
import { existsSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { posix, win32 } from 'node:path';
import { shortenEmail } from '../shared/format';
import type { Provider } from '../shared/types';
import { folderLabel, normalizeFolder, sameFolder } from './claude-accounts';

/**
 * A window's account key is `string | null` (settings.windows): null and absolute folders are Claude
 * Code accounts (Phases 6, 7); ChatGPT accounts carry this prefix — `codex:default` for Codex's own
 * folder, `codex:<folder>` for an added one. A Claude folder is always absolute, so it never starts
 * with it (a Windows drive letter is one character).
 */
export const CODEX_PREFIX = 'codex:';
export const CODEX_DEFAULT_KEY = 'codex:default';
/** Most added Codex folders kept in the settings. */
export const MAX_CODEX_HOMES = 20;
/** The Codex sign-in file — only its existence and time are ever looked at, never its contents. */
export const CODEX_AUTH_FILE = 'auth.json';
/** OpenAI's page about Codex (command-line tool, app, editor extension). */
export const CODEX_SETUP_URL = 'https://developers.openai.com/codex';
/** Where ChatGPT shows the same numbers (help article "Using Codex with your ChatGPT plan"). */
export const CODEX_USAGE_URL = 'https://chatgpt.com/codex/settings/usage';

const pathFor = (platform: NodeJS.Platform) => (platform === 'win32' ? win32 : posix);

export function isCodexKey(key: string | null): key is string {
  return key !== null && key.startsWith(CODEX_PREFIX);
}

export function providerOf(key: string | null): Provider {
  return isCodexKey(key) ? 'codex' : 'claude';
}

/** The key of a Codex folder (null = Codex's default folder). */
export function codexKey(dir: string | null): string {
  return dir === null ? CODEX_DEFAULT_KEY : `${CODEX_PREFIX}${dir}`;
}

/** The added folder a key names; null for the default account (and for a key that isn't Codex's). */
export function codexDirOf(key: string): string | null {
  return key === CODEX_DEFAULT_KEY || !isCodexKey(key) ? null : key.slice(CODEX_PREFIX.length);
}

/** Codex's own folder: the app's CODEX_HOME, else `~/.codex` (as Codex itself decides). */
export function defaultCodexHome(platform: NodeJS.Platform, env: NodeJS.ProcessEnv, home: string): string {
  return env.CODEX_HOME?.trim() || pathFor(platform).join(home, '.codex');
}

/** The Codex folder (CODEX_HOME) of an account key. */
export function codexHomeOf(key: string, platform: NodeJS.Platform, env: NodeJS.ProcessEnv, home: string): string {
  return codexDirOf(key) ?? defaultCodexHome(platform, env, home);
}

/**
 * The account `dir` names (as a key) and the folder list after choosing it: Codex's own folder is the
 * default account, a known folder is used as stored, a new one is added.
 */
export function chooseCodexFolder(
  homes: readonly string[],
  dir: string | null,
  defaultHome: string,
  platform: NodeJS.Platform,
): { codexHomes: string[]; key: string } {
  if (dir === null || sameFolder(dir, defaultHome, platform)) return { codexHomes: [...homes], key: CODEX_DEFAULT_KEY };
  const known = homes.find((d) => sameFolder(d, dir, platform));
  if (known !== undefined) return { codexHomes: [...homes], key: codexKey(known) };
  return { codexHomes: [...homes, dir].slice(-MAX_CODEX_HOMES), key: codexKey(dir) };
}

/**
 * Where *Add ChatGPT account (sign in)…* keeps a new account: `~/.codex-account-2`, `-3`, … next to
 * Codex's own `~/.codex`, the first number neither on disk nor in the list (the app decides, as for
 * Claude Code accounts, D69). It is that account's CODEX_HOME from then on.
 */
export function nextCodexFolder(home: string, homes: readonly string[], platform: NodeJS.Platform, exists: (dir: string) => boolean): string {
  const path = pathFor(platform);
  for (let n = 2; ; n++) {
    const dir = path.join(home, `.codex-account-${n}`);
    if (!exists(dir) && !homes.some((d) => sameFolder(d, dir, platform))) return dir;
  }
}

/** How the log names a ChatGPT account: no folder paths, just a short key (D31, D64). */
export function codexLogName(key: string, platform: NodeJS.Platform): string {
  const dir = codexDirOf(key);
  if (dir === null) return 'chatgpt default';
  const hash = createHash('sha256').update(platform === 'win32' || platform === 'darwin' ? normalizeFolder(dir, platform).toLowerCase() : normalizeFolder(dir, platform));
  return `chatgpt folder ${hash.digest('hex').slice(0, 6)}`;
}

/** Name of a ChatGPT account's own state folder in `userData/accounts/` (cached snapshot, history, notifications). */
export function codexStateKey(key: string, platform: NodeJS.Platform): string {
  const dir = codexDirOf(key);
  const id = dir === null ? CODEX_DEFAULT_KEY : CODEX_PREFIX + (platform === 'win32' || platform === 'darwin' ? normalizeFolder(dir, platform).toLowerCase() : normalizeFolder(dir, platform));
  return createHash('sha256').update(id).digest('hex').slice(0, 12);
}

/**
 * A ChatGPT account where space is tight (tray tooltip, notifications, menu items, the desktop
 * picker): "ChatGPT · e-mail", or the folder while *Show account* is off or the e-mail is unknown.
 * The provider is always named — the same e-mail can have a Claude window next to it.
 */
export function codexShortLabel(key: string, email: string | null, showEmail: boolean, home: string, platform: NodeJS.Platform): string {
  if (showEmail && email) return `ChatGPT · ${shortenEmail(email, 24)}`;
  const dir = codexDirOf(key);
  return dir === null ? 'ChatGPT' : `ChatGPT · ${folderLabel(dir, home, platform, 24)}`;
}

/**
 * ChatGPT must not hide in the menu (D101). When Codex is signed in to ChatGPT on this computer (its
 * `auth.json` exists — only that is checked, never what is in it) and no ChatGPT window was ever
 * open, the app starts with one, once: 'main' — the only window, a Claude one with nothing to show
 * yet (no Claude Code, never signed in), shows ChatGPT instead; 'add' — a ChatGPT window opens next
 * to the Claude ones; 'none' — nothing changes.
 */
export function chatGptAtStart(input: {
  /** The accounts of the saved windows (settings.windows), the main window first. */
  windows: readonly (string | null)[];
  /** settings.chatGptShown: a ChatGPT window was open before (also one the user closed again). */
  chatGptShown: boolean;
  codexSignedIn: boolean;
  /** Claude Code is installed or has signed in on this computer before. */
  claudeSetUp: boolean;
}): 'none' | 'main' | 'add' {
  if (input.chatGptShown || input.windows.some((account) => isCodexKey(account)) || !input.codexSignedIn) return 'none';
  return !input.claudeSetUp && input.windows.length === 1 && input.windows[0] === null ? 'main' : 'add';
}

export interface CodexMenuEntry {
  /** The account key (`codex:…`). */
  key: string;
  label: string;
  /** The account of the window whose menu this is. */
  selected: boolean;
  hasWindow: boolean;
}

/** Menu → *ChatGPT account*: "ada@example.com — ~\.codex (default)", then the added folders. */
export function codexMenuEntries(input: {
  homes: readonly string[];
  selected: string | null | undefined;
  windows: ReadonlyArray<string | null>;
  defaultHome: string;
  emailOf(key: string): string | null;
  showEmail: boolean;
  home: string;
  platform: NodeJS.Platform;
}): CodexMenuEntry[] {
  const keys = [CODEX_DEFAULT_KEY, ...input.homes.map((dir) => codexKey(dir))];
  return keys.map((key) => {
    const dir = codexDirOf(key);
    const folder = folderLabel(dir ?? input.defaultHome, input.home, input.platform) + (dir === null ? ' (default)' : '');
    const email = input.showEmail ? input.emailOf(key) : null;
    return {
      key,
      label: email ? `${shortenEmail(email, 40)} — ${folder}` : folder,
      selected: key === input.selected,
      hasWindow: input.windows.includes(key),
    };
  });
}

/**
 * `--codex-home=<folder>` among command-line arguments: undefined when absent or empty, null for
 * `default`, else the folder, resolved against `cwd` (like --claude-config-dir, D50).
 */
export function codexHomeArg(argv: readonly string[], cwd: string, platform: NodeJS.Platform): string | null | undefined {
  const prefix = '--codex-home=';
  const arg = argv.findLast((a) => a.startsWith(prefix));
  const value = arg?.slice(prefix.length).trim().replace(/^"(.*)"$/, '$1');
  if (!value) return undefined;
  if (value.toLowerCase() === 'default') return null;
  return normalizeFolder(value, platform, cwd);
}

// --- Finding the user's Codex ------------------------------------------------------------------------

export interface CodexLookup {
  platform: NodeJS.Platform;
  env: NodeJS.ProcessEnv;
  home: string;
  exists?: (file: string) => boolean;
  listDir?: (dir: string) => string[];
  /** Modification time (ms) of a file or folder; 0 when unknown. */
  mtime?: (file: string) => number;
  /** Where a symbolic link points (npm's `codex` on macOS / Linux is one to a Node script). */
  realpath?: (file: string) => string;
}

function safeReadDir(dir: string): string[] {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}

function safeMtime(file: string): number {
  try {
    return statSync(file).mtimeMs;
  } catch {
    return 0;
  }
}

function safeRealpath(file: string): string {
  try {
    return realpathSync(file);
  } catch {
    return file;
  }
}

const binaryName = (platform: NodeJS.Platform) => (platform === 'win32' ? 'codex.exe' : 'codex');

/**
 * The native binary inside an npm installation of `@openai/codex` (`<packages>/@openai/codex*`):
 * `vendor/<target>/codex/codex[.exe]`, also inside a nested platform package. npm's own `codex` is a
 * Node script, which a GUI app can't always run (no `node` on its PATH) — the binary needs nothing.
 */
function npmVendorBinary(packagesDir: string, platform: NodeJS.Platform, list: (dir: string) => string[], exists: (file: string) => boolean): string | null {
  const path = pathFor(platform);
  const scope = path.join(packagesDir, '@openai');
  const name = binaryName(platform);
  const lookIn = (pkg: string): string | null => {
    const vendor = path.join(pkg, 'vendor');
    for (const target of list(vendor)) {
      const file = path.join(vendor, target, 'codex', name);
      if (exists(file)) return file;
    }
    return null;
  };
  for (const pkg of list(scope).filter((p) => p.startsWith('codex'))) {
    const dir = path.join(scope, pkg);
    const found = lookIn(dir);
    if (found) return found;
    const nested = path.join(dir, 'node_modules', '@openai');
    for (const sub of list(nested).filter((p) => p.startsWith('codex'))) {
      const inner = lookIn(path.join(nested, sub));
      if (inner) return inner;
    }
  }
  return null;
}

/** "openai.chatgpt-26.1120.50957-win32-x64" → [26, 1120, 50957]; null for any other folder. */
function extensionVersion(entry: string): number[] | null {
  const match = /^openai\.chatgpt-(\d+)\.(\d+)\.(\d+)/.exec(entry);
  return match ? match.slice(1).map(Number) : null;
}

const byVersionDesc = (a: number[], b: number[]) => b.map((n, i) => n - (a[i] ?? 0)).find((d) => d !== 0) ?? 0;

/**
 * A Codex the overlay can start directly (never through a shell), or null:
 * 1. the command-line tool — a native `codex(.exe)` on PATH or in the installers' folders, or the
 *    binary behind npm's shim;
 * 2. the Codex desktop app's copy (Windows `%LOCALAPPDATA%\OpenAI\Codex\bin\<build>\codex.exe`, the
 *    newest build; macOS `Codex.app/Contents/Resources/codex`);
 * 3. the binary in the newest Codex extension of VS Code (or Cursor, Windsurf, VSCodium):
 *    `extensions/openai.chatgpt-<version>-<platform>/bin/<os-arch>/codex(.exe)`.
 * All three are the user's own Codex; every one has the app server the overlay talks to.
 */
export function findCodexBinary(lookup: CodexLookup): string | null {
  const { platform, env, home } = lookup;
  const exists = lookup.exists ?? existsSync;
  const list = lookup.listDir ?? safeReadDir;
  const mtime = lookup.mtime ?? safeMtime;
  const realpath = lookup.realpath ?? safeRealpath;
  const path = pathFor(platform);
  const win = platform === 'win32';
  const name = binaryName(platform);

  const pathDirs = (env.PATH ?? env.Path ?? '').split(win ? ';' : ':').map((d) => d.trim().replace(/^"|"$/g, '')).filter(Boolean);
  const localAppData = env.LOCALAPPDATA || path.join(home, 'AppData', 'Local');
  const extraDirs = win
    ? [path.join(env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'npm'), path.join(localAppData, 'Microsoft', 'WinGet', 'Links'), path.join(home, '.local', 'bin')]
    : [path.join(home, '.local', 'bin'), '/opt/homebrew/bin', '/usr/local/bin', path.join(home, '.npm-global', 'bin')];
  for (const dir of [...pathDirs, ...extraDirs]) {
    const file = path.join(dir, name);
    if (win) {
      if (exists(file)) return file;
      // npm's `codex.cmd` shim runs a Node script; the package carries the native binary.
      if (exists(path.join(dir, 'codex.cmd'))) {
        const vendored = npmVendorBinary(path.join(dir, 'node_modules'), platform, list, exists);
        if (vendored) return vendored;
      }
      continue;
    }
    if (!exists(file)) continue;
    const target = realpath(file);
    if (!/\.(c|m)?js$/.test(target)) return file; // a native binary (Homebrew, a download)
    // npm: <prefix>/bin/codex → <prefix>/lib/node_modules/@openai/codex/bin/codex.js
    const packages = path.dirname(path.dirname(path.dirname(path.dirname(target))));
    const vendored = npmVendorBinary(packages, platform, list, exists);
    if (vendored) return vendored;
  }

  if (win) {
    const appBin = path.join(localAppData, 'OpenAI', 'Codex', 'bin');
    const builds = list(appBin)
      .map((build) => path.join(appBin, build, name))
      .filter((file) => exists(file))
      .sort((a, b) => mtime(b) - mtime(a));
    if (builds[0]) return builds[0];
  } else if (platform === 'darwin') {
    for (const apps of ['/Applications', path.join(home, 'Applications')]) {
      const file = path.join(apps, 'Codex.app', 'Contents', 'Resources', 'codex');
      if (exists(file)) return file;
    }
  }

  for (const folder of ['.vscode', '.vscode-insiders', '.cursor', '.windsurf', '.vscode-oss']) {
    const extensions = path.join(home, folder, 'extensions');
    const newestFirst = list(extensions)
      .flatMap((entry) => {
        const version = extensionVersion(entry);
        return version ? [{ entry, version }] : [];
      })
      .sort((a, b) => byVersionDesc(a.version, b.version));
    for (const { entry } of newestFirst) {
      const binDir = path.join(extensions, entry, 'bin');
      for (const target of list(binDir)) {
        const file = path.join(binDir, target, name);
        if (exists(file)) return file;
      }
    }
  }
  return null;
}
