// Talks to the user's own Codex through its app server (Phase 12): `codex app-server` speaks
// JSON-RPC 2.0 over stdio, one JSON message per line, without the "jsonrpc" field — the interface
// OpenAI documents for products that integrate Codex (developers.openai.com/codex/app-server). The
// overlay starts it hidden and directly (no shell), asks, and closes its stdin, which ends it:
//   initialize → initialized → account/read → account/rateLimits/read
// Codex uses and renews its own ChatGPT sign-in for that (it persists and refreshes the tokens
// itself); the overlay never reads `auth.json`, never sees a token, sends no prompt, starts no
// thread — so no model is used and no session file is written. Sign-in is Codex's own too:
// `account/login/start` returns the URL of ChatGPT's sign-in page, which opens in the user's browser,
// and Codex's local callback stores the sign-in. Pure module (Node only, no Electron).
import { spawn, type ChildProcess } from 'node:child_process';
import { createInterface } from 'node:readline';
import { killTree } from './claude-code-renewal';
import { UsageHttpError } from './usage-errors';
import { SourceFailedError, SourceUnavailableError } from './usage-source';

/** Longest a whole limits read may take (start, sign-in check, request) before Codex is ended. */
export const CODEX_READ_TIMEOUT_MS = 45_000;
/** Longest Codex's browser sign-in may take before it is cancelled. */
export const CODEX_LOGIN_TIMEOUT_MS = 15 * 60_000;
/** Ask for the limits without the reset-credit details: meant for background polls (it keeps the count). */
export const RATE_LIMITS_PARAMS = { excludeResetCreditDetails: true } as const;

/**
 * Environment of a hidden Codex: the account's CODEX_HOME (an added folder; the default account keeps
 * the app's own, i.e. Codex's default), without API keys — the overlay only wants the ChatGPT sign-in.
 */
export function codexEnv(base: NodeJS.ProcessEnv, codexHome: string | null): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...base };
  for (const name of ['OPENAI_API_KEY', 'CODEX_API_KEY', 'ELECTRON_RUN_AS_NODE']) delete env[name];
  if (codexHome !== null) env.CODEX_HOME = codexHome;
  return env;
}

/** A JSON-RPC error answer from Codex (or a request that got none). */
export class CodexRpcError extends Error {
  override name = 'CodexRpcError';
  readonly code: number | null;

  constructor(message: string, code: number | null = null) {
    super(message);
    this.code = code;
  }
}

/** JSON-RPC's "method not found": a Codex too old for this request. */
const METHOD_NOT_FOUND = -32601;

export interface StartOptions {
  env: NodeJS.ProcessEnv;
  cwd: string;
  /** For tests: something that behaves like child_process.spawn. */
  spawn?: typeof spawn;
  platform?: NodeJS.Platform;
}

/** One running `codex app-server`: requests, notifications, closing. */
export class AppServer {
  readonly child: ChildProcess;
  private readonly pending = new Map<number, { resolve: (v: unknown) => void; reject: (e: Error) => void }>();
  private readonly listeners = new Map<string, Array<(params: unknown) => void>>();
  private nextId = 1;
  private ended: Error | null = null;
  private stderr = '';
  private readonly platform: NodeJS.Platform;

  constructor(bin: string, options: StartOptions) {
    this.platform = options.platform ?? process.platform;
    this.child = (options.spawn ?? spawn)(bin, ['app-server'], {
      cwd: options.cwd,
      env: options.env,
      stdio: ['pipe', 'pipe', 'pipe'],
      windowsHide: true,
      shell: false,
      // Its own process group elsewhere, so a timeout can end the whole tree (Windows: taskkill /T).
      detached: this.platform !== 'win32',
    });
    this.child.stderr?.on('data', (chunk: Buffer) => {
      if (this.stderr.length < 4000) this.stderr += chunk.toString('utf8');
    });
    if (this.child.stdout) createInterface({ input: this.child.stdout }).on('line', (line) => this.receive(line));
    const end = (why: string) => this.fail(new CodexRpcError(why));
    this.child.on('error', (err) => end(`Codex couldn't start (${err.message})`));
    this.child.on('exit', (code) => end(`Codex ended (exit code ${code ?? 'none'})${this.stderrHint()}`));
    this.child.stdin?.on('error', () => {}); // EPIPE after Codex has ended: the 'exit' handler reports it
  }

  /** The last line Codex wrote to stderr, for the log (it never carries secrets, but stays short). */
  private stderrHint(): string {
    const last = this.stderr.trim().split(/\r?\n/).at(-1)?.trim();
    return last ? `: ${last.slice(0, 160)}` : '';
  }

  private receive(line: string): void {
    let message: unknown;
    try {
      message = JSON.parse(line);
    } catch {
      return; // not a protocol line
    }
    if (typeof message !== 'object' || message === null) return;
    const m = message as { id?: unknown; method?: unknown; params?: unknown; result?: unknown; error?: { code?: unknown; message?: unknown } };
    if (typeof m.id === 'number' && this.pending.has(m.id) && m.method === undefined) {
      const waiter = this.pending.get(m.id)!;
      this.pending.delete(m.id);
      if (m.error) waiter.reject(new CodexRpcError(String(m.error.message ?? 'error'), typeof m.error.code === 'number' ? m.error.code : null));
      else waiter.resolve(m.result);
      return;
    }
    if (typeof m.method === 'string') {
      // A request from the server (approvals and the like) is never expected: no thread is started.
      if (m.id !== undefined) this.write({ id: m.id, error: { code: METHOD_NOT_FOUND, message: 'not supported by this client' } });
      else for (const listener of this.listeners.get(m.method) ?? []) listener(m.params);
    }
  }

  private write(message: unknown): void {
    if (this.ended || !this.child.stdin?.writable) return;
    this.child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  private fail(err: Error): void {
    if (this.ended) return;
    this.ended = err;
    for (const waiter of this.pending.values()) waiter.reject(err);
    this.pending.clear();
  }

  request(method: string, params: unknown): Promise<unknown> {
    if (this.ended) return Promise.reject(this.ended);
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.write({ id, method, params });
    });
  }

  notify(method: string, params?: unknown): void {
    this.write(params === undefined ? { method } : { method, params });
  }

  on(method: string, listener: (params: unknown) => void): void {
    this.listeners.set(method, [...(this.listeners.get(method) ?? []), listener]);
  }

  /** The handshake; returns Codex's version from its user agent ("…/0.171.0-alpha.13.2 (…"), when it says. */
  async initialize(version: string): Promise<string | null> {
    const result = (await this.request('initialize', {
      clientInfo: { name: 'claude_usage', title: 'Claude Usage', version },
      capabilities: { experimentalApi: false },
    })) as { userAgent?: unknown } | null;
    this.notify('initialized');
    const agent = typeof result?.userAgent === 'string' ? result.userAgent : '';
    return /\/(\d+\.\d+\.\d+[\w.-]*)/.exec(agent)?.[1] ?? null;
  }

  /** Ends Codex: closing stdin makes it exit by itself; after `graceMs` the process tree is killed. */
  close(graceMs = 3000): void {
    this.fail(new CodexRpcError('closed'));
    try {
      this.child.stdin?.end();
    } catch {
      // already closed
    }
    const timer = setTimeout(() => {
      if (this.child.exitCode === null && this.child.signalCode === null) killTree(this.child.pid, this.platform);
    }, graceMs);
    timer.unref?.();
    this.child.once('exit', () => clearTimeout(timer));
  }

  kill(): void {
    this.fail(new CodexRpcError('killed'));
    killTree(this.child.pid, this.platform);
  }
}

/** What one read brings: whose sign-in it is, the limits (null when there is no ChatGPT sign-in), Codex's version. */
export interface CodexRead {
  /** `account/read`'s answer as it came. */
  account: unknown;
  /** `account/rateLimits/read`'s answer, or null when Codex has no ChatGPT sign-in to ask with. */
  limits: unknown;
  version: string | null;
}

/** Is `account/read`'s answer a ChatGPT sign-in (the only one with plan limits)? */
export function isChatgptAccount(account: unknown): boolean {
  const a = (account as { account?: { type?: unknown } } | null)?.account;
  return a?.type === 'chatgpt';
}

/**
 * One limits read: starts Codex, asks, ends it. Rejects with CodexRpcError (Codex's own answer or the
 * process ending), or a timeout.
 */
export async function readCodexUsage(bin: string, appVersion: string, options: StartOptions, timeoutMs = CODEX_READ_TIMEOUT_MS): Promise<CodexRead> {
  const server = new AppServer(bin, options);
  const timer = setTimeout(() => server.kill(), timeoutMs);
  try {
    const version = await server.initialize(appVersion);
    const account = await server.request('account/read', {});
    const limits = isChatgptAccount(account) ? await server.request('account/rateLimits/read', RATE_LIMITS_PARAMS) : null;
    return { account, limits, version };
  } catch (err) {
    if (err instanceof CodexRpcError && err.message === 'killed') throw new CodexRpcError(`Codex didn't answer within ${Math.round(timeoutMs / 1000)} s`);
    throw err;
  } finally {
    clearTimeout(timer);
    server.close();
  }
}

/**
 * What a failed read means for the window (usage-service decides from the error's class):
 * - a Codex too old for the request → unavailable (Auto goes on to Codex's logs);
 * - signed out by Codex / sign-in no longer valid → sign in again;
 * - 429 → rate-limited (with the usual backoff);
 * - can't reach OpenAI → network error;
 * - anything else → an error with Codex's own words.
 * Codex's messages aren't a stable interface, hence loose patterns; unknown text is shown as it is.
 */
export function classifyCodexError(err: unknown): Error {
  if (err instanceof SourceUnavailableError || err instanceof SourceFailedError || err instanceof UsageHttpError) return err;
  const message = err instanceof Error ? err.message : String(err);
  const short = message.replace(/\s+/g, ' ').slice(0, 200);
  if (err instanceof CodexRpcError && err.code === METHOD_NOT_FOUND) {
    return new SourceUnavailableError({ kind: 'error', message: 'This Codex is too old to report your limits. Update Codex.' });
  }
  if (/\b429\b|too many requests|rate[- ]?limited/i.test(message)) return new UsageHttpError(429, null);
  if (/\b40[13]\b|unauthori[sz]ed|forbidden|refresh token|token (has )?expired|log ?in again|sign ?in again|re-?authenticate|not (logged|signed) in|authentication required/i.test(message)) {
    return new SourceUnavailableError({ kind: 'token-expired', reason: 'sign-in-ended', message: 'Codex’s ChatGPT sign-in has ended. Sign in again.' });
  }
  if (/error sending request|connect|dns|resolve|network|timed? ?out|offline|unreachable|ENOTFOUND|ECONN/i.test(message) && !/didn't answer/.test(message)) {
    return new SourceFailedError({ kind: 'network-error', message: `Can’t reach OpenAI (${short}).` }, 30);
  }
  return new SourceFailedError({ kind: 'error', message: `Codex: ${short}` }, 60);
}

/** A running browser sign-in through Codex. */
export interface CodexLogin {
  /** ChatGPT's sign-in page (OpenAI's own), to open in the user's browser. */
  authUrl: string;
  /** Resolves when Codex reports the result: true = signed in. Never rejects. */
  done: Promise<{ success: boolean; error: string | null }>;
  /** Stops waiting (and cancels the sign-in in Codex). */
  cancel(): void;
}

/**
 * Starts Codex's ChatGPT sign-in for one Codex folder: `account/login/start` with type `chatgpt`
 * gives the sign-in page's URL; Codex listens for the browser's callback itself and stores the
 * sign-in in that folder. The overlay only opens the URL and waits for `account/login/completed`.
 */
export async function startCodexLogin(bin: string, appVersion: string, options: StartOptions, timeoutMs = CODEX_LOGIN_TIMEOUT_MS): Promise<CodexLogin> {
  const server = new AppServer(bin, options);
  let settle: (result: { success: boolean; error: string | null }) => void = () => {};
  const done = new Promise<{ success: boolean; error: string | null }>((resolve) => {
    settle = resolve;
  });
  let loginId: string | null = null;
  let finished = false;
  const finish = (result: { success: boolean; error: string | null }) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    settle(result);
    setTimeout(() => server.close(), 1500).unref?.(); // let Codex finish writing the sign-in
  };
  const timer = setTimeout(() => cancel('timed out'), timeoutMs);
  const cancel = (why: string) => {
    if (finished) return;
    if (loginId) void server.request('account/login/cancel', { loginId }).catch(() => {});
    finish({ success: false, error: why });
  };
  server.on('account/login/completed', (params) => {
    const p = (params ?? {}) as { success?: unknown; error?: unknown; loginId?: unknown };
    if (loginId && typeof p.loginId === 'string' && p.loginId !== loginId) return;
    finish({ success: p.success === true, error: typeof p.error === 'string' ? p.error : null });
  });
  server.child.once('exit', () => finish({ success: false, error: 'Codex ended' }));
  try {
    await server.initialize(appVersion);
    const started = (await server.request('account/login/start', { type: 'chatgpt' })) as { authUrl?: unknown; loginId?: unknown } | null;
    if (typeof started?.authUrl !== 'string' || !/^https:\/\//.test(started.authUrl)) throw new CodexRpcError('Codex gave no sign-in page');
    loginId = typeof started.loginId === 'string' ? started.loginId : null;
    return { authUrl: started.authUrl, done, cancel: () => cancel('cancelled') };
  } catch (err) {
    finish({ success: false, error: err instanceof Error ? err.message : String(err) });
    throw err;
  }
}
