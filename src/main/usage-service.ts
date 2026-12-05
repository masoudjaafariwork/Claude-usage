// Polls the selected usage source(s) and owns the usage state (last snapshot + status).
// Auto mode tries the window's sources in order — Claude Code, then Claude Desktop's history; or
// Codex, then its session logs (Phase 12) — one at a time, and falling back is not an error. Pure
// module: all I/O lives in the sources.
import { EventEmitter } from 'node:events';
import type { SourceId, SourceMode, Status, StatusKind, UsageSnapshot } from '../shared/types';
import type { LogFn } from './log';
import { UsageHttpError } from './usage-errors';
import { UsageParseError } from './usage-parse';
import { SourceFailedError, SourceUnavailableError, errorMessage, type UsageSource } from './usage-source';

export interface UsageServiceDeps {
  /** The window's sources (Claude's two and Codex's two; which ones count follows its account). */
  sources: Readonly<Partial<Record<SourceId, UsageSource>>>;
  /** Current source mode from settings (Claude's or ChatGPT's, by the window's account). */
  mode(): SourceMode;
  /** The order Auto tries the sources in; the last one is the local fallback. Default AUTO_ORDER (Claude). */
  autoOrder?(): readonly SourceId[];
  /** Whose servers a network error couldn't reach: "Anthropic" (default) or "OpenAI". */
  serviceName?(): string;
  /** Auto with nothing set up at all: what the card says (default: Claude's "not signed in"). */
  notSetUp?(): Status;
  /** Current polling interval from settings, in seconds. */
  intervalSec(): number;
  now?(): number;
  log?: LogFn;
}

export const AUTO_ORDER: readonly SourceId[] = ['claude-code', 'claude-desktop'];
export const CODEX_AUTO_ORDER: readonly SourceId[] = ['codex', 'codex-logs'];
/** How often to look again while no source is usable (local file reads only). */
export const RECHECK_CREDENTIALS_SEC = 60;
/** Never schedule two automatic requests closer than this. */
export const MIN_GAP_SEC = 30;
export const MAX_BACKOFF_SEC = 30 * 60;
/** Manual refreshes closer together than this are ignored. */
const MANUAL_MIN_GAP_MS = 5_000;

/**
 * Auto mode with no usable source: which problem to show. An expired Claude Code token (or an
 * unreadable credentials file) is the actionable one; with nothing set up at all, a "not signed
 * in" banner lists every way to fix it.
 */
const AUTO_STATUS_PRIORITY: readonly StatusKind[] = ['token-expired', 'error'];

/** States in which a poll makes no network request (only local file reads). */
const UNAVAILABLE_KINDS: ReadonlySet<StatusKind> = new Set(['no-credentials', 'token-expired', 'desktop-unavailable']);

export const SOURCE_LABELS: Readonly<Record<SourceId, string>> = {
  'claude-code': 'Claude Code',
  'claude-desktop': 'Claude Desktop',
  codex: 'Codex',
  'codex-logs': 'Codex logs',
};

export function backoffSec(baseSec: number, failures: number): number {
  return Math.min(MAX_BACKOFF_SEC, baseSec * 2 ** Math.max(0, failures - 1));
}

const CLAUDE_NOT_SET_UP: Status = { kind: 'no-credentials', message: 'Sign in to Claude Code, or open the Claude desktop app.' };

export function autoStatus(unavailable: readonly Status[], notSetUp: Status = CLAUDE_NOT_SET_UP): Status {
  for (const kind of AUTO_STATUS_PRIORITY) {
    const hit = unavailable.find((status) => status.kind === kind);
    if (hit) return hit;
  }
  // Signed out by Claude Code, or on a plan without Claude Code: say so rather than "not signed in".
  const why = unavailable.find((status) => status.kind === 'no-credentials' && status.reason !== undefined);
  // The first source's own words ("Codex isn't installed", "not signed in") beat a generic line.
  const first = unavailable[0];
  if (!why && first?.kind === 'no-credentials' && notSetUp !== CLAUDE_NOT_SET_UP) return first;
  return why ?? notSetUp;
}

export class UsageService extends EventEmitter<{ change: [] }> {
  snapshot: UsageSnapshot | null;
  status: Status = { kind: 'loading' };
  refreshing = false;
  /**
   * Why sources were unavailable in the last round — also when Auto went on to the next one, e.g.
   * Claude Code's expired sign-in behind Claude Desktop's numbers (Phase 8 renews it).
   */
  unavailable: Partial<Record<SourceId, Status>> = {};

  private readonly deps: UsageServiceDeps;
  private timer: NodeJS.Timeout | null = null;
  private running = false;
  private repollAfterCurrent = false;
  private failures = 0;
  private lastRequestAt = 0;
  private lastLogged = '';
  /** Bumped when another Claude Code account is chosen; results of older requests are dropped. */
  private generation = 0;

  constructor(deps: UsageServiceDeps, initialSnapshot: UsageSnapshot | null = null) {
    super();
    this.deps = deps;
    this.snapshot = initialSnapshot;
  }

  start(): void {
    this.running = true;
    void this.poll();
  }

  stop(): void {
    this.running = false;
    this.clearTimer();
  }

  /**
   * Manual refresh (button / menu / wake from sleep): a real request, even with a token the API
   * refused before — the button never answers from memory (D111). Ignored when it would just hammer
   * the API.
   */
  refreshNow(): void {
    if (!this.running || this.refreshing) return;
    const { kind, nextAttemptAt } = this.status;
    if (kind === 'rate-limited' && nextAttemptAt && Date.parse(nextAttemptAt) > this.now()) return;
    if (this.now() - this.lastRequestAt < MANUAL_MIN_GAP_MS) return;
    this.forgetRefusals();
    void this.poll();
  }

  /** The source mode changed: poll right away. */
  sourcesChanged(): void {
    if (!this.running) return;
    if (this.refreshing) this.repollAfterCurrent = true;
    else void this.poll();
  }

  /**
   * Another Claude Code account (config folder) was chosen: show its own cached data (or nothing)
   * and poll it at once. A request still running for the previous account is discarded when it
   * returns, so its numbers never show up as the new account's.
   */
  accountChanged(snapshot: UsageSnapshot | null): void {
    this.generation++;
    this.snapshot = snapshot;
    this.status = { kind: 'loading' };
    this.unavailable = {};
    this.failures = 0;
    this.lastLogged = '';
    this.emit('change');
    this.sourcesChanged();
  }

  private get autoOrder(): readonly SourceId[] {
    return this.deps.autoOrder?.() ?? AUTO_ORDER;
  }

  /** The local, no-network fallback of this window: Claude Desktop's history or Codex's logs. */
  private get fallbackId(): SourceId | undefined {
    return this.autoOrder.at(-1);
  }

  /**
   * A local source wrote new data (Claude Desktop a sample, Codex a log record). Re-read it when it
   * is (or may become) the source; in those states a poll costs no network request.
   */
  localDataChanged(id: SourceId): void {
    if (!this.autoOrder.includes(id)) return;
    const mode = this.deps.mode();
    const onIt = this.status.kind === 'ok' && this.snapshot?.source === id;
    if (mode === id || (mode === 'auto' && (onIt || UNAVAILABLE_KINDS.has(this.status.kind)))) {
      this.sourcesChanged();
    }
  }

  /** Claude Desktop wrote a new sample (see localDataChanged). */
  desktopHistoryChanged(): void {
    this.localDataChanged('claude-desktop');
  }

  /**
   * Claude Code (or Codex) rewrote its sign-in (it renewed its token, or signed in or out). Look
   * again when that can help: the first source is unavailable, or Auto is showing the local
   * fallback's numbers. Not while rate-limited or offline — that would skip the backoff.
   */
  credentialsChanged(): void {
    const mode = this.deps.mode();
    const fallback = this.fallbackId;
    const onFallback = this.status.kind === 'ok' && this.snapshot?.source === fallback;
    if (mode !== fallback && (onFallback || UNAVAILABLE_KINDS.has(this.status.kind))) this.sourcesChanged();
  }

  /**
   * Claude Code renewed its sign-in in the background (Phase 8): a token the API refused before may
   * work now (Claude Code used it, or wrote a new one), so look again at once.
   */
  signInRenewed(): void {
    this.forgetRefusals();
    this.credentialsChanged();
  }

  private forgetRefusals(): void {
    for (const source of Object.values(this.deps.sources)) source?.forgetRefusal?.();
  }

  /** Re-plan the next automatic poll, e.g. after the interval setting changed. */
  reschedule(): void {
    if (this.running && !this.refreshing && this.status.kind === 'ok') this.schedule(this.nextOkDelaySec());
  }

  async poll(): Promise<void> {
    this.clearTimer();
    this.refreshing = true;
    this.emit('change');
    let delaySec: number;
    do {
      this.repollAfterCurrent = false;
      delaySec = await this.attempt();
    } while (this.repollAfterCurrent && this.running);
    this.refreshing = false;
    if (this.running) this.schedule(delaySec);
    this.emit('change');
  }

  /** One round over the sources: updates snapshot/status and returns seconds until the next attempt. */
  async attempt(): Promise<number> {
    this.lastRequestAt = this.now();
    const generation = this.generation;
    const mode = this.deps.mode();
    const order = mode === 'auto' ? this.autoOrder : [mode];
    const unavailable: Status[] = [];
    const bySource: Partial<Record<SourceId, Status>> = {};
    for (const id of order) {
      const shown = this.snapshot;
      const shownFetchedAt = mode === 'auto' && shown && shown.source !== id ? Date.parse(shown.fetchedAt) : null;
      const source = this.deps.sources[id];
      try {
        if (!source) throw new SourceUnavailableError({ kind: 'error', message: `${SOURCE_LABELS[id]} isn't a source of this window.` });
        const snapshot = await source.fetch({ shownFetchedAt });
        // Another account was chosen meanwhile: poll() asks again for that one.
        if (generation !== this.generation) return MIN_GAP_SEC;
        this.snapshot = snapshot;
        this.status = { kind: 'ok' };
        this.unavailable = bySource;
        this.failures = 0;
        this.logState(`ok via ${SOURCE_LABELS[id]}`);
        return this.nextOkDelaySec();
      } catch (err) {
        if (generation !== this.generation) return MIN_GAP_SEC;
        if (err instanceof SourceUnavailableError) {
          unavailable.push(err.status);
          bySource[id] = err.status;
          continue;
        }
        this.unavailable = bySource;
        this.failures++;
        const delay = this.handleFetchError(err);
        this.logState(`${SOURCE_LABELS[id]}: ${this.status.kind} — ${this.status.message ?? ''}`, 'warn');
        return delay;
      }
    }
    this.unavailable = bySource;
    this.status = mode === 'auto' ? autoStatus(unavailable, this.deps.notSetUp?.()) : (unavailable[0] ?? { kind: 'error' });
    this.logState(`no usable source (${mode}): ${unavailable.map((s) => s.kind).join(', ')}`);
    return RECHECK_CREDENTIALS_SEC;
  }

  private handleFetchError(err: unknown): number {
    const interval = this.deps.intervalSec();
    if (err instanceof SourceFailedError) {
      this.status = err.status;
      return backoffSec(err.baseSec, this.failures);
    }
    if (err instanceof UsageHttpError) {
      if (err.status === 429) {
        this.status = { kind: 'rate-limited', message: 'The usage API is rate-limiting requests. Retrying automatically.' };
        const wait = err.retryAfterSec ?? backoffSec(interval, this.failures);
        return Math.min(MAX_BACKOFF_SEC, Math.max(MIN_GAP_SEC, wait));
      }
      if (err.status === 403) {
        // Not a refusal of the token (usage-source.ts): Anthropic refused the way here — a VPN exit or
        // a region it doesn't serve, a proxy. To the user that is "can't reach Anthropic" (D111).
        this.status = { kind: 'network-error', message: 'Anthropic refused the connection from this network (HTTP 403).' };
        return backoffSec(30, this.failures);
      }
      this.status = { kind: 'error', message: `The usage API returned an error (HTTP ${err.status}).` };
      return backoffSec(60, this.failures);
    }
    if (err instanceof UsageParseError) {
      this.status = { kind: 'error', message: 'Unrecognized response from the usage API. The app may need an update.' };
      return interval;
    }
    this.status = { kind: 'network-error', message: `Can't reach ${this.deps.serviceName?.() ?? 'Anthropic'} (${errorMessage(err)}).` };
    return backoffSec(30, this.failures);
  }

  /** Normal interval, shortened so we poll again just after the earliest reset. */
  private nextOkDelaySec(): number {
    const now = this.now();
    let delay = this.deps.intervalSec();
    for (const meter of this.snapshot?.meters ?? []) {
      if (!meter.resetsAt) continue;
      const untilReset = (Date.parse(meter.resetsAt) - now) / 1000 + 5;
      if (untilReset > 0 && untilReset < delay) delay = untilReset;
    }
    return Math.max(MIN_GAP_SEC, Math.round(delay));
  }

  /** Logs status changes and source switches (not every identical poll). */
  private logState(line: string, level: 'info' | 'warn' = 'info'): void {
    if (line === this.lastLogged) return;
    this.lastLogged = line;
    this.deps.log?.(level, line);
  }

  private schedule(delaySec: number): void {
    this.clearTimer();
    if (this.status.kind !== 'ok') {
      this.status = { ...this.status, nextAttemptAt: new Date(this.now() + delaySec * 1000).toISOString() };
    }
    this.timer = setTimeout(() => void this.poll(), delaySec * 1000);
  }

  private clearTimer(): void {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private now(): number {
    return this.deps.now ? this.deps.now() : Date.now();
  }
}
