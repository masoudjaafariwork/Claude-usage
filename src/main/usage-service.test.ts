import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { SourceMode } from '../shared/types';
import { CredentialsNotFoundError, type ClaudeCodeAccount, type ClaudeCredentials } from './credentials';
import { DesktopSource } from './desktop-source';
import { mockRawUsage } from './mock';
import { UsageHttpError, errorBodySummary, refusesToken } from './usage-errors';
import { parseUsage } from './usage-parse';
import { ClaudeCodeSource, REJECTED_RETRY_MS } from './usage-source';
import { MIN_GAP_SEC, RECHECK_CREDENTIALS_SEC, UsageService, backoffSec } from './usage-service';

const NOW = Date.parse('2026-09-23T12:00:00Z');
const MIN = 60_000;
const HOUR = 60 * MIN;

const creds = (overrides: Partial<ClaudeCredentials> = {}): ClaudeCredentials => ({
  accessToken: 'token-a',
  expiresAt: NOW + 8 * HOUR,
  refreshTokenExpiresAt: null,
  subscriptionType: 'max',
  rateLimitTier: 'default_claude_max_20x',
  source: 'file',
  ...overrides,
});

interface Setup {
  mode?: SourceMode;
  readCredentials?: () => Promise<ClaudeCredentials>;
  fetchUsage?: (token: string) => Promise<unknown>;
  /** Age of Claude Desktop's newest sample in ms; null = no history file. */
  desktopAgeMs?: number | null;
  now?: () => number;
}

function service(setup: Setup = {}) {
  const counts = { reads: 0, fetches: 0, desktopReads: 0 };
  let mode: SourceMode = setup.mode ?? 'auto';
  const now = setup.now ?? (() => NOW);
  const claudeCode = new ClaudeCodeSource({
    readCredentials: () => {
      counts.reads++;
      return (setup.readCredentials ?? (async () => creds()))();
    },
    fetchUsage: (token) => {
      counts.fetches++;
      return (setup.fetchUsage ?? (async () => mockRawUsage(NOW, { session: 20, weekly: 50, fable: 30 })))(token);
    },
    now,
  });
  const desktopAge = setup.desktopAgeMs === undefined ? null : setup.desktopAgeMs;
  const desktop = new DesktopSource({
    readHistory: async () => {
      counts.desktopReads++;
      return desktopAge === null
        ? null
        : JSON.stringify({ version: 2, samples: [{ t: now() - desktopAge, org: 'org', u: { fh: 7, sd: 61 } }] });
    },
    claudeCodeAccount: async () => null,
    now,
  });
  const svc = new UsageService({
    sources: { 'claude-code': claudeCode, 'claude-desktop': desktop },
    mode: () => mode,
    intervalSec: () => 180,
    now,
  });
  return { svc, counts, setMode: (m: SourceMode) => (mode = m) };
}

const expiredCreds = async () => creds({ expiresAt: NOW - 1 });
const noCreds = async (): Promise<ClaudeCredentials> => Promise.reject(new CredentialsNotFoundError('x'));

// ---- Claude Code source (behaviour kept from Phase 1) -------------------------------------------

test('a successful fetch stores the snapshot and schedules the normal interval', async () => {
  const { svc } = service();
  const delay = await svc.attempt();
  assert.equal(svc.status.kind, 'ok');
  assert.equal(svc.snapshot?.plan, 'Max 20×');
  assert.equal(svc.snapshot?.source, 'claude-code');
  assert.equal(svc.snapshot?.meters[0]?.percent, 20);
  assert.equal(delay, 180);
});

test('polls again shortly after the earliest reset when it comes before the interval', async () => {
  const { svc } = service({
    fetchUsage: async () => ({ limits: [{ kind: 'session', percent: 50, resets_at: new Date(NOW + 100_000).toISOString() }] }),
  });
  assert.equal(await svc.attempt(), 105);
});

test('never schedules closer than MIN_GAP_SEC, even right before a reset', async () => {
  const { svc } = service({
    fetchUsage: async () => ({ limits: [{ kind: 'session', percent: 50, resets_at: new Date(NOW + 1_000).toISOString() }] }),
  });
  assert.equal(await svc.attempt(), MIN_GAP_SEC);
});

test('Claude Code only: missing credentials → no-credentials, re-checked without calling the API', async () => {
  const { svc, counts } = service({ mode: 'claude-code', readCredentials: noCreds });
  assert.equal(await svc.attempt(), RECHECK_CREDENTIALS_SEC);
  assert.equal(svc.status.kind, 'no-credentials');
  assert.equal(counts.fetches, 0);
  assert.equal(counts.desktopReads, 0, 'Claude Code only never looks at Claude Desktop');
});

test('an expired token is not sent to the API', async () => {
  const { svc, counts } = service({ mode: 'claude-code', readCredentials: expiredCreds });
  assert.equal(await svc.attempt(), RECHECK_CREDENTIALS_SEC);
  assert.equal(svc.status.kind, 'token-expired');
  assert.equal(counts.fetches, 0);
});

test('Claude Code data is labelled with the account from .claude.json', async () => {
  const source = (account: ClaudeCodeAccount | null) =>
    new ClaudeCodeSource({
      readCredentials: async () => creds(),
      fetchUsage: async () => mockRawUsage(NOW, { session: 20, weekly: 50, fable: 30 }),
      readAccount: async () => account,
      now: () => NOW,
    });
  const ada = { email: 'ada@example.com', name: 'Ada Lovelace', orgName: 'Analytical Engines Ltd', orgUuid: 'org-1' };
  assert.deepEqual((await source(ada).fetch()).account, { email: 'ada@example.com', name: 'Ada Lovelace', organization: 'Analytical Engines Ltd' });
  assert.equal((await source(null).fetch()).account, undefined);
});

test('a 401 marks the token rejected until Claude Code writes a new one', async () => {
  let token = 'token-a';
  const { svc, counts } = service({
    readCredentials: async () => creds({ accessToken: token }),
    fetchUsage: async (t) => {
      if (t === 'token-a') throw new UsageHttpError(401, null);
      return mockRawUsage(NOW, { session: 1, weekly: 2, fable: 3 });
    },
  });
  await svc.attempt();
  assert.equal(svc.status.kind, 'token-expired');
  await svc.attempt();
  assert.equal(counts.fetches, 1, 'same rejected token is not retried');
  token = 'token-b';
  await svc.attempt();
  assert.equal(svc.status.kind, 'ok');
  assert.equal(counts.fetches, 2);
});

test('a refused token is sent again after 5, 10, 20, then every 30 min — no restart needed (D111)', async () => {
  let now = NOW;
  let refuse = true;
  const { svc, counts } = service({
    now: () => now,
    fetchUsage: async () => {
      if (refuse) throw new UsageHttpError(401, null);
      return mockRawUsage(NOW, { session: 1, weekly: 2, fable: 3 });
    },
  });
  const sentAt: number[] = [];
  for (let minute = 0; minute <= 70; minute++) {
    now = NOW + minute * MIN;
    const before = counts.fetches;
    await svc.attempt();
    if (counts.fetches > before) sentAt.push(minute);
  }
  assert.deepEqual(sentAt, [0, 5, 15, 35, 65]);
  assert.deepEqual(REJECTED_RETRY_MS, [5, 10, 20, 30].map((m) => m * MIN));
  refuse = false; // the refusal passed (an outage, a VPN's 401): numbers come back by themselves
  now += 30 * MIN;
  await svc.attempt();
  assert.equal(svc.status.kind, 'ok');
});

test('Refresh now sends a refused token again at once — the button never answers from memory (D111)', async () => {
  let now = NOW;
  let refuse = true;
  const { svc, counts } = service({
    mode: 'claude-code',
    now: () => now,
    fetchUsage: async () => {
      if (refuse) throw new UsageHttpError(401, null);
      return mockRawUsage(NOW, { session: 1, weekly: 2, fable: 3 });
    },
  });
  svc.start();
  await svc.poll();
  assert.equal(svc.status.reason, 'rejected');
  const sent = counts.fetches;
  refuse = false; // the refusal passed; the next timed try would only come in 5 min
  now += 10_000;
  svc.refreshNow();
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));
  svc.stop();
  assert.equal(counts.fetches, sent + 1, 'one real request');
  assert.equal(svc.status.kind, 'ok');
});

test('a 403 that isn’t about the token is the network’s: "can’t reach", the token stays in use (D111)', async () => {
  // What every account got at once when the owner's VPN reconnected (2026-11-30 … 2026-12-05).
  const { svc, counts } = service({
    mode: 'claude-code',
    fetchUsage: async () => Promise.reject(new UsageHttpError(403, null, '{"type":"error","error":{"type":"forbidden","message":"Request not allowed"}}')),
  });
  assert.equal(await svc.attempt(), 30);
  assert.equal(svc.status.kind, 'network-error');
  assert.match(svc.status.message ?? '', /HTTP 403/);
  assert.equal(await svc.attempt(), 60, 'backs off like an unreachable server');
  assert.equal(counts.fetches, 2, 'not held back as a rejected token');
  assert.equal(svc.unavailable['claude-code'], undefined, 'no sign-in problem, so no renewal');

  // A 403 that says the token was revoked is the sign-in's (Claude Code's own rule).
  const revoked = service({
    mode: 'claude-code',
    fetchUsage: async () =>
      Promise.reject(new UsageHttpError(403, null, '{"type":"error","error":{"type":"permission_error","message":"OAuth token has been revoked. Please obtain a new token."}}')),
  }).svc;
  await revoked.attempt();
  assert.deepEqual([revoked.status.kind, revoked.status.reason], ['token-expired', 'rejected']);
});

test('refusesToken: every 401; a 403 only when Anthropic says it is about the OAuth token', () => {
  assert.ok(refusesToken(401, ''));
  assert.ok(refusesToken(401, '<html>…</html>'));
  assert.ok(refusesToken(403, '{"error":{"type":"permission_error","message":"OAuth token has been revoked. Please obtain a new token."}}'));
  assert.ok(refusesToken(403, '{"error":{"type":"permission_error","message":"OAuth authentication is currently not allowed for this organization."}}'));
  assert.ok(refusesToken(403, '{"type":"error","error":{"type":"authentication_error","message":"Invalid bearer token"}}'));
  assert.ok(!refusesToken(403, ''));
  assert.ok(!refusesToken(403, '{"type":"error","error":{"type":"forbidden","message":"Request not allowed"}}'));
  assert.ok(!refusesToken(403, '<!DOCTYPE html><html><head><title>Just a moment...</title></head></html>'));
  assert.ok(!refusesToken(429, 'OAuth token has been revoked'));
});

test('errorBodySummary: the API’s error type and message, an HTML page’s title, or the first words', () => {
  assert.equal(errorBodySummary('{"type":"error","error":{"type":"forbidden","message":"Request not allowed"}}'), 'forbidden: Request not allowed');
  assert.equal(errorBodySummary('<!DOCTYPE html><html><head><title>Just a moment...</title></head><body>…</body></html>'), 'HTML page "Just a moment..."');
  assert.equal(errorBodySummary('<html><body>Forbidden</body></html>'), 'HTML page');
  assert.equal(errorBodySummary('  Access\n denied  '), 'Access denied');
  assert.equal(errorBodySummary(''), '');
  assert.equal(errorBodySummary('x'.repeat(300)).length, 120);
});

test('a 429 honours Retry-After and keeps the previous snapshot', async () => {
  let fail = false;
  const { svc } = service({
    fetchUsage: async () => {
      if (fail) throw new UsageHttpError(429, 600);
      return mockRawUsage(NOW, { session: 20, weekly: 50, fable: 30 });
    },
  });
  await svc.attempt();
  const before = svc.snapshot;
  fail = true;
  assert.equal(await svc.attempt(), 600);
  assert.equal(svc.status.kind, 'rate-limited');
  assert.equal(svc.snapshot, before);
});

test('network errors back off exponentially', async () => {
  const { svc } = service({ fetchUsage: async () => Promise.reject(new Error('net::ERR_INTERNET_DISCONNECTED')) });
  assert.equal(await svc.attempt(), 30);
  assert.equal(await svc.attempt(), 60);
  assert.equal(await svc.attempt(), 120);
  assert.equal(svc.status.kind, 'network-error');
});

test('an unrecognized response is reported as an error', async () => {
  const { svc } = service({ fetchUsage: async () => ({ unexpected: true }) });
  assert.equal(await svc.attempt(), 180);
  assert.equal(svc.status.kind, 'error');
});

test('backoffSec doubles per failure and is capped', () => {
  assert.deepEqual([1, 2, 3, 4].map((n) => backoffSec(30, n)), [30, 60, 120, 240]);
  assert.equal(backoffSec(600, 10), 1800);
});

// ---- Source selection and Auto fallback (Phase 3) ----------------------------------------------

test('Auto: expired Claude Code token + recent Desktop sample → data via Claude Desktop, not an error', async () => {
  const { svc, counts } = service({ readCredentials: expiredCreds, desktopAgeMs: 6 * MIN });
  assert.equal(await svc.attempt(), 180);
  assert.equal(svc.status.kind, 'ok');
  assert.equal(svc.snapshot?.source, 'claude-desktop');
  assert.deepEqual(svc.snapshot?.meters.map((m) => m.percent), [7, 61]);
  assert.equal(counts.fetches, 0);
});

test('Auto: once Claude Code’s token is renewed, it switches back to Claude Code', async () => {
  let current = creds({ expiresAt: NOW - 1 });
  const { svc } = service({ readCredentials: async () => current, desktopAgeMs: 6 * MIN });
  await svc.attempt();
  assert.equal(svc.snapshot?.source, 'claude-desktop');
  current = creds({ accessToken: 'renewed' });
  await svc.attempt();
  assert.equal(svc.status.kind, 'ok');
  assert.equal(svc.snapshot?.source, 'claude-code');
});

test('Auto: expired token and Desktop not running → token-expired banner, last data kept', async () => {
  let current = creds();
  const { svc } = service({ readCredentials: async () => current, desktopAgeMs: 45 * MIN });
  await svc.attempt();
  const before = svc.snapshot;
  current = creds({ expiresAt: NOW - 1 });
  assert.equal(await svc.attempt(), RECHECK_CREDENTIALS_SEC);
  assert.equal(svc.status.kind, 'token-expired');
  assert.equal(svc.snapshot, before);
});

test('why Claude Code can’t be used (Phase 8): expired, rejected, or the sign-in itself is over', async () => {
  const reason = async (read: () => Promise<ClaudeCredentials>, fetchUsage?: () => Promise<unknown>) => {
    const { svc } = service({ mode: 'claude-code', readCredentials: read, fetchUsage });
    await svc.attempt();
    return [svc.status.kind, svc.status.reason];
  };
  assert.deepEqual(await reason(expiredCreds), ['token-expired', 'expired']);
  assert.deepEqual(await reason(async () => creds({ expiresAt: NOW - 1, refreshTokenExpiresAt: NOW + HOUR })), ['token-expired', 'expired']);
  assert.deepEqual(await reason(async () => creds({ expiresAt: NOW - 1, refreshTokenExpiresAt: NOW - 1 })), ['token-expired', 'sign-in-ended']);
  const refused = async () => Promise.reject(new UsageHttpError(401, null));
  assert.deepEqual(await reason(async () => creds(), refused), ['token-expired', 'rejected']);
  // The free plan doesn't include Claude Code: not something a renewal can fix.
  assert.deepEqual(await reason(async () => creds({ subscriptionType: 'free' }), refused), ['no-credentials', 'free-plan']);
  // Claude Code emptied its sign-in (it couldn't renew it) vs. never signed in.
  const signedOut = async (): Promise<ClaudeCredentials> => Promise.reject(new CredentialsNotFoundError('x', true));
  assert.deepEqual(await reason(signedOut), ['no-credentials', 'sign-in-ended']);
  assert.deepEqual(await reason(noCreds), ['no-credentials', undefined]);
  const auto = service({ readCredentials: signedOut, desktopAgeMs: null }).svc;
  await auto.attempt();
  assert.equal(auto.status.reason, 'sign-in-ended', 'Auto keeps the reason');
});

test('after a background renewal, a token the API refused earlier is tried again', async () => {
  let refuse = true;
  const { svc, counts } = service({
    mode: 'claude-code',
    fetchUsage: async () => {
      if (refuse) throw new UsageHttpError(401, null);
      return mockRawUsage(NOW, { session: 1, weekly: 2, fable: 3 });
    },
  });
  svc.start();
  await svc.poll();
  assert.equal(svc.status.reason, 'rejected');
  refuse = false; // Claude Code's /usage worked with the same token
  svc.signInRenewed();
  await new Promise((resolve) => setImmediate(resolve));
  await svc.poll();
  svc.stop();
  assert.equal(svc.status.kind, 'ok');
  assert.ok(counts.fetches >= 2);
});

test('Auto: Claude Code’s expired sign-in behind Claude Desktop’s numbers is still known (for its renewal)', async () => {
  const { svc } = service({ readCredentials: expiredCreds, desktopAgeMs: 6 * MIN });
  await svc.attempt();
  assert.equal(svc.snapshot?.source, 'claude-desktop');
  assert.equal(svc.unavailable['claude-code']?.reason, 'expired');
  const free = service({
    readCredentials: async () => creds({ subscriptionType: 'free' }),
    fetchUsage: async () => Promise.reject(new UsageHttpError(403, null)),
    desktopAgeMs: null,
  }).svc;
  await free.attempt();
  assert.equal(free.status.reason, 'free-plan', 'Auto says why rather than a plain "not signed in"');
});

test('Auto: nothing available → one "not signed in" status naming both ways to fix it', async () => {
  const { svc } = service({ readCredentials: noCreds, desktopAgeMs: null });
  await svc.attempt();
  assert.equal(svc.status.kind, 'no-credentials');
  assert.match(svc.status.message ?? '', /Claude Code.*Claude desktop app/);
});

test('Auto: a Desktop sample older than the data shown does not replace it', async () => {
  let clock = NOW;
  let current = creds();
  // Desktop's sample is always 10 min old; Claude Code data is fresh.
  const { svc } = service({ readCredentials: async () => current, desktopAgeMs: 10 * MIN, now: () => clock });
  await svc.attempt();
  assert.equal(svc.snapshot?.source, 'claude-code');
  current = creds({ expiresAt: clock - 1 });
  clock += 2 * MIN;
  await svc.attempt();
  assert.equal(svc.status.kind, 'token-expired', 'the 12-min-old Claude Code data stays, marked stale');
  assert.equal(svc.snapshot?.source, 'claude-code');
});

test('Auto: a transient Claude Code error is reported, not hidden behind Desktop data', async () => {
  const { svc, counts } = service({ fetchUsage: async () => Promise.reject(new Error('net::ERR_TIMED_OUT')), desktopAgeMs: 2 * MIN });
  await svc.attempt();
  assert.equal(svc.status.kind, 'network-error');
  assert.equal(counts.desktopReads, 0);
});

test('Claude Desktop only: Claude Code is never read; a stale sample → desktop-unavailable', async () => {
  const fresh = service({ mode: 'claude-desktop', desktopAgeMs: 3 * MIN });
  await fresh.svc.attempt();
  assert.equal(fresh.svc.snapshot?.source, 'claude-desktop');
  assert.equal(fresh.counts.reads, 0);

  const stale = service({ mode: 'claude-desktop', desktopAgeMs: 2 * HOUR });
  assert.equal(await stale.svc.attempt(), RECHECK_CREDENTIALS_SEC);
  assert.equal(stale.svc.status.kind, 'desktop-unavailable');
});

test('switching the mode takes effect on the next attempt', async () => {
  const { svc, setMode } = service({ desktopAgeMs: 3 * MIN });
  await svc.attempt();
  assert.equal(svc.snapshot?.source, 'claude-code');
  setMode('claude-desktop');
  await svc.attempt();
  assert.equal(svc.snapshot?.source, 'claude-desktop', 'Desktop-only mode shows its sample even if older');
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

test('a new Desktop sample is picked up at once only when Desktop is (or may become) the source', async () => {
  const onDesktop = service({ readCredentials: expiredCreds, desktopAgeMs: 4 * MIN });
  onDesktop.svc.start();
  await settle();
  const reads = onDesktop.counts.desktopReads;
  onDesktop.svc.desktopHistoryChanged();
  await settle();
  assert.equal(onDesktop.counts.desktopReads, reads + 1);
  onDesktop.svc.stop();

  const onClaudeCode = service({ desktopAgeMs: 4 * MIN });
  onClaudeCode.svc.start();
  await settle();
  const fetches = onClaudeCode.counts.fetches;
  onClaudeCode.svc.desktopHistoryChanged();
  await settle();
  assert.equal(onClaudeCode.counts.fetches, fetches, 'no extra API request while Claude Code is the source');
  onClaudeCode.svc.stop();
});

test('a rewritten credentials file brings Claude Code back at once — but never skips a backoff', async () => {
  // Expired → Claude Code renews its token → recovered without waiting for the 60 s re-check.
  let current = creds({ expiresAt: NOW - 1 });
  const expired = service({ mode: 'claude-code', readCredentials: async () => current });
  expired.svc.start();
  await settle();
  assert.equal(expired.svc.status.kind, 'token-expired');
  current = creds({ accessToken: 'renewed' });
  expired.svc.credentialsChanged();
  await settle();
  assert.equal(expired.svc.status.kind, 'ok');
  expired.svc.stop();

  // Auto on Claude Desktop's numbers → switches back to Claude Code.
  let auto = creds({ expiresAt: NOW - 1 });
  const onDesktop = service({ readCredentials: async () => auto, desktopAgeMs: 3 * MIN });
  onDesktop.svc.start();
  await settle();
  assert.equal(onDesktop.svc.snapshot?.source, 'claude-desktop');
  auto = creds({ accessToken: 'renewed' });
  onDesktop.svc.credentialsChanged();
  await settle();
  assert.equal(onDesktop.svc.snapshot?.source, 'claude-code');
  onDesktop.svc.stop();

  // Offline: a credentials change must not trigger an extra request inside the backoff.
  const offline = service({ fetchUsage: async () => Promise.reject(new Error('net::ERR_INTERNET_DISCONNECTED')) });
  offline.svc.start();
  await settle();
  const fetches = offline.counts.fetches;
  offline.svc.credentialsChanged();
  await settle();
  assert.equal(offline.counts.fetches, fetches);
  offline.svc.stop();
});

test('another account: its cached data at once, a request still running for the old one is dropped, then polled', async () => {
  let finishOld: (raw: unknown) => void = () => {};
  const { svc, counts } = service({
    mode: 'claude-code',
    fetchUsage: () =>
      counts.fetches === 1
        ? new Promise((resolve) => (finishOld = resolve)) // the previous account's request, still running
        : Promise.resolve(mockRawUsage(NOW, { session: 70, weekly: 10, fable: 5 })),
  });
  const sessions: number[] = [];
  svc.on('change', () => {
    const percent = svc.snapshot?.meters.find((m) => m.id === 'session')?.percent;
    if (percent !== undefined) sessions.push(percent);
  });
  svc.start();
  await settle();
  assert.equal(svc.refreshing, true);

  const cached = parseUsage(mockRawUsage(NOW - HOUR, { session: 40, weekly: 20, fable: 5 }), null, new Date(NOW - HOUR));
  svc.accountChanged(cached);
  assert.equal(svc.snapshot, cached);
  assert.equal(svc.status.kind, 'loading');

  finishOld(mockRawUsage(NOW, { session: 20, weekly: 50, fable: 30 }));
  await settle();
  assert.equal(svc.status.kind, 'ok');
  assert.equal(svc.snapshot?.meters.find((m) => m.id === 'session')?.percent, 70);
  assert.equal(counts.fetches, 2);
  assert.ok(!sessions.includes(20), 'the old account’s numbers never showed');
  svc.stop();
});

test('ChatGPT window (Phase 12): Auto asks Codex, then its logs; failures keep their own card state', async () => {
  const { CodexLogsSource, CodexSource } = await import('./codex-source');
  const { SourceFailedError } = await import('./usage-source');
  const { CODEX_AUTO_ORDER } = await import('./usage-service');
  const limits = { rateLimits: { primary: { usedPercent: 12, windowDurationMins: 300, resetsAt: NOW / 1000 + 3600 }, secondary: { usedPercent: 40, windowDurationMins: 10080 } } };
  let codexAnswer: () => Promise<unknown> = async () => ({ account: { account: { type: 'chatgpt', email: 'a@b.example', planType: 'plus' } }, limits, version: '0.171.0' });
  let logReads = 0;
  const svc = new UsageService({
    sources: {
      codex: new CodexSource({ findCodex: () => 'codex', read: () => codexAnswer() as never, now: () => NOW }),
      'codex-logs': new CodexLogsSource({
        readLatest: async () => {
          logReads++;
          // Written as late as the data Codex itself reported (older records never replace newer data, D29).
          return { at: NOW, accountId: null, limits: { primary: { used_percent: 30, window_minutes: 300 } } };
        },
        expectedAccountId: () => null,
        logsOnly: () => false,
        now: () => NOW,
      }),
    },
    mode: () => 'auto',
    autoOrder: () => CODEX_AUTO_ORDER,
    serviceName: () => 'OpenAI',
    intervalSec: () => 180,
    now: () => NOW,
  });

  await svc.attempt();
  assert.deepEqual([svc.status.kind, svc.snapshot?.source, svc.snapshot?.plan], ['ok', 'codex', 'Plus']);
  assert.equal(logReads, 0, 'the logs are only read when Codex itself is unavailable');

  codexAnswer = async () => ({ account: { account: null }, limits: null, version: null }); // signed out
  await svc.attempt();
  assert.deepEqual([svc.status.kind, svc.snapshot?.source], ['ok', 'codex-logs']);
  assert.equal(svc.unavailable.codex?.kind, 'no-credentials');

  codexAnswer = () => Promise.reject(new SourceFailedError({ kind: 'network-error', message: 'Can’t reach OpenAI (x).' }, 30));
  const delay = await svc.attempt();
  assert.deepEqual([svc.status.kind, svc.status.message], ['network-error', 'Can’t reach OpenAI (x).']);
  assert.equal(delay, 30, 'backs off from the error’s own base');
  assert.equal(logReads, 1, 'a network error is reported, never hidden behind the logs (D29)');

  codexAnswer = () => Promise.reject(new Error('socket hang up'));
  await svc.attempt();
  assert.deepEqual([svc.status.kind, svc.status.message], ['error', 'Codex: socket hang up'], 'Codex’s own words when they match nothing known');
});

test('ChatGPT window: nothing set up → Codex’s own words; new log records are read when they can help', async () => {
  const { CodexLogsSource, CodexSource } = await import('./codex-source');
  const { CODEX_AUTO_ORDER } = await import('./usage-service');
  let logReads = 0;
  let mode: SourceMode = 'auto';
  const svc = new UsageService({
    sources: {
      codex: new CodexSource({ findCodex: () => null, read: () => assert.fail('no Codex'), now: () => NOW }),
      'codex-logs': new CodexLogsSource({
        readLatest: async () => {
          logReads++;
          return null;
        },
        expectedAccountId: () => null,
        logsOnly: () => mode === 'codex-logs',
        now: () => NOW,
      }),
    },
    mode: () => mode,
    autoOrder: () => CODEX_AUTO_ORDER,
    notSetUp: () => ({ kind: 'no-credentials', message: 'Sign in with ChatGPT.' }),
    intervalSec: () => 180,
    now: () => NOW,
  });
  svc.start();
  await settle();
  assert.equal(svc.status.kind, 'no-credentials');
  assert.match(svc.status.message ?? '', /isn’t installed/);
  const before = logReads;
  svc.localDataChanged('claude-desktop'); // not this window's source
  await settle();
  assert.equal(logReads, before);
  svc.localDataChanged('codex-logs');
  await settle();
  assert.equal(logReads, before + 1);
  mode = 'codex-logs';
  svc.sourcesChanged();
  await settle();
  assert.equal(svc.status.kind, 'desktop-unavailable');
  svc.stop();
});
