// The two sources of a ChatGPT window (Phase 12):
// - CodexSource: the user's own Codex, run hidden for each poll (codex-app-server.ts) — whose sign-in
//   it is and the plan's limits, the same numbers as chatgpt.com/codex/settings/usage;
// - CodexLogsSource: the newest `rate_limits` record Codex wrote into its session logs while the user
//   worked with it — no process, no network; only for the account Codex last reported (like Claude
//   Desktop's samples only for Claude Code's org, D51).
// Pure module: the I/O is injected (main.ts, mock.ts).
import { open, readdir, stat } from 'node:fs/promises';
import { posix, win32 } from 'node:path';
import type { UsageSnapshot } from '../shared/types';
import { classifyCodexError, isChatgptAccount, type CodexRead } from './codex-app-server';
import { codexAccountInfo, parseCodexAccount, parseCodexLogLimits, parseCodexRateLimits } from './codex-usage';
import { SourceUnavailableError, type FetchContext, type UsageSource } from './usage-source';

export interface CodexSourceDeps {
  /** The user's Codex binary, or null when there is none (codex-accounts.ts → findCodexBinary). */
  findCodex(): string | null;
  /** One read through Codex's app server (readCodexUsage). */
  read(bin: string): Promise<CodexRead>;
  now(): number;
}

export class CodexSource implements UsageSource {
  readonly id = 'codex' as const;
  private readonly deps: CodexSourceDeps;
  /** Codex's version, as its app server last said (for the log). */
  version: string | null = null;

  constructor(deps: CodexSourceDeps) {
    this.deps = deps;
  }

  async fetch(): Promise<UsageSnapshot> {
    const bin = this.deps.findCodex();
    if (!bin) {
      throw new SourceUnavailableError({ kind: 'no-credentials', message: 'Codex isn’t installed on this computer. Get Codex, then sign in with ChatGPT.' });
    }
    let read: CodexRead;
    try {
      read = await this.deps.read(bin);
    } catch (err) {
      throw classifyCodexError(err);
    }
    this.version = read.version;
    const account = parseCodexAccount(read.account);
    if (!account.type) {
      throw new SourceUnavailableError({ kind: 'no-credentials', message: 'Codex isn’t signed in. Sign in with your ChatGPT account.' });
    }
    if (!isChatgptAccount(read.account) || read.limits === null) {
      throw new SourceUnavailableError({
        kind: 'no-credentials',
        reason: 'api-key',
        message: 'Codex is signed in with an API key: plan limits come with a ChatGPT sign-in.',
      });
    }
    return parseCodexRateLimits(read.limits, new Date(this.deps.now()), codexAccountInfo(account), account.planType);
  }
}

/** One `rate_limits` record from Codex's session logs. */
export interface CodexLogRecord {
  /** The record as written (snake_case). */
  limits: unknown;
  /** When Codex wrote it (epoch ms). */
  at: number;
  /** The ChatGPT account of that session (`session_meta.creator_account_id`), when it says. */
  accountId: string | null;
}

/** Records older than this don't count in Auto (Codex writes one with every turn while it works). */
export const CODEX_LOGS_AUTO_MAX_AGE_MS = 20 * 60_000;
/** *Codex logs only*: older records are still shown ("as of …"); a week covers the weekly window. */
export const CODEX_LOGS_ONLY_MAX_AGE_MS = 7 * 24 * 60 * 60_000;

export interface CodexLogsSourceDeps {
  readLatest(): Promise<CodexLogRecord | null>;
  /** The account Codex last reported for this window (its snapshot's `accountId`), when known. */
  expectedAccountId(): string | null;
  /** True in *Codex logs only* mode: older records count too. */
  logsOnly(): boolean;
  now(): number;
}

export class CodexLogsSource implements UsageSource {
  readonly id = 'codex-logs' as const;
  private readonly deps: CodexLogsSourceDeps;

  constructor(deps: CodexLogsSourceDeps) {
    this.deps = deps;
  }

  async fetch(context: FetchContext): Promise<UsageSnapshot> {
    const unavailable = (message: string) => new SourceUnavailableError({ kind: 'desktop-unavailable', message });
    const record = await this.deps.readLatest();
    if (!record) throw unavailable('Codex has written no limits on this computer yet. They appear once you use Codex.');
    const expected = this.deps.expectedAccountId();
    if (expected && record.accountId && record.accountId !== expected) {
      throw unavailable('Codex’s newest session belongs to another ChatGPT account.');
    }
    const maxAge = this.deps.logsOnly() ? CODEX_LOGS_ONLY_MAX_AGE_MS : CODEX_LOGS_AUTO_MAX_AGE_MS;
    if (this.deps.now() - record.at > maxAge) {
      throw unavailable('No recent limits in Codex’s logs: Codex records them while you use it.');
    }
    // Never replace newer data from Codex itself with an older log record (Auto mode).
    if (context.shownFetchedAt !== null && record.at < context.shownFetchedAt) {
      throw unavailable('Codex’s logs have nothing newer than the data shown.');
    }
    try {
      return parseCodexLogLimits(record.limits, new Date(record.at), record.accountId);
    } catch {
      throw unavailable('Codex’s newest log record has no limits this app knows.');
    }
  }
}

// --- Reading Codex's session logs ----------------------------------------------------------------------
// `<CODEX_HOME>/sessions/<yyyy>/<mm>/<dd>/rollout-<time>-<id>.jsonl`: the first line is the session's
// `session_meta` (with `creator_account_id`), later lines are events; every `token_count` event carries
// `rate_limits` (seen with Codex 0.171). Only these two kinds of line are used; prompts and answers in
// the same files are never parsed or kept.

/** How much of a log's end is read to find its last record (one turn's events are far smaller). */
const TAIL_BYTES = 256 * 1024;
/** How many of the newest logs are looked at. */
const MAX_FILES = 6;

const joinFor = (dir: string, ...parts: string[]) => (dir.includes('\\') ? win32.join(dir, ...parts) : posix.join(dir, ...parts));

async function list(dir: string): Promise<string[]> {
  try {
    return await readdir(dir);
  } catch {
    return [];
  }
}

/** The newest session logs: walks the date folders from the newest and stops once it has enough. */
async function newestLogs(sessionsDir: string): Promise<string[]> {
  const desc = (names: string[]) => names.filter((n) => /^\d+$/.test(n)).sort((a, b) => Number(b) - Number(a));
  const files: Array<{ file: string; mtime: number }> = [];
  for (const year of desc(await list(sessionsDir))) {
    for (const month of desc(await list(joinFor(sessionsDir, year)))) {
      for (const day of desc(await list(joinFor(sessionsDir, year, month)))) {
        const dayDir = joinFor(sessionsDir, year, month, day);
        for (const name of await list(dayDir)) {
          if (!/^rollout-.*\.jsonl$/.test(name)) continue;
          const file = joinFor(dayDir, name);
          try {
            files.push({ file, mtime: (await stat(file)).mtimeMs });
          } catch {
            // removed meanwhile
          }
        }
        if (files.length >= MAX_FILES) return files.sort((a, b) => b.mtime - a.mtime).slice(0, MAX_FILES).map((f) => f.file);
      }
    }
  }
  return files.sort((a, b) => b.mtime - a.mtime).map((f) => f.file);
}

async function readRange(file: string, start: number, length: number): Promise<string> {
  const handle = await open(file, 'r');
  try {
    const buffer = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buffer, 0, length, start);
    return buffer.subarray(0, bytesRead).toString('utf8');
  } finally {
    await handle.close();
  }
}

/** The last `rate_limits` record in one log's text (lines are read from the end). */
export function lastLimitsRecord(text: string): { limits: unknown; at: number } | null {
  const lines = text.split('\n');
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i]!;
    if (!line.includes('"rate_limits":{')) continue;
    try {
      const event = JSON.parse(line) as { timestamp?: unknown; payload?: { rate_limits?: unknown } };
      const at = typeof event.timestamp === 'string' ? Date.parse(event.timestamp) : NaN;
      const limits = event.payload?.rate_limits;
      if (limits && typeof limits === 'object' && !Number.isNaN(at)) return { limits, at };
    } catch {
      // a line cut by the tail read, or being written: try the one before
    }
  }
  return null;
}

/**
 * `creator_account_id` of a log's first line (its `session_meta`). That line also holds Codex's long
 * base instructions, so it may be cut by the head read: the id (near its start) is matched, not parsed.
 */
export function sessionAccountId(firstLine: string): string | null {
  if (!/"type"\s*:\s*"session_meta"/.test(firstLine)) return null;
  return /"creator_account_id"\s*:\s*"([^"\\]{1,200})"/.exec(firstLine)?.[1] ?? null;
}

/** The newest `rate_limits` record of a Codex folder's session logs, or null. Read-only. */
export async function readCodexLogLimits(codexHome: string): Promise<CodexLogRecord | null> {
  let best: CodexLogRecord | null = null;
  for (const file of await newestLogs(joinFor(codexHome, 'sessions'))) {
    try {
      const size = (await stat(file)).size;
      const tail = await readRange(file, Math.max(0, size - TAIL_BYTES), Math.min(size, TAIL_BYTES));
      const record = lastLimitsRecord(tail);
      if (!record || (best && record.at <= best.at)) continue;
      const head = await readRange(file, 0, Math.min(size, 64 * 1024));
      best = { ...record, accountId: sessionAccountId(head.split('\n', 1)[0] ?? '') };
    } catch {
      // unreadable or removed meanwhile: the next one
    }
  }
  return best;
}
