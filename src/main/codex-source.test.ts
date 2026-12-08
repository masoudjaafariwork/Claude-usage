import assert from 'node:assert/strict';
import { test } from 'node:test';
import realAccount from './fixtures/codex-account-2026-11.json';
import realLimits from './fixtures/codex-rate-limits-2026-11.json';
import sessionLog from './fixtures/codex-session-log-2026-11.json';
import { CodexRpcError, classifyCodexError, isCodexAccountCheckError, type CodexRead } from './codex-app-server';
import { CODEX_LOGS_AUTO_MAX_AGE_MS, CodexLogsSource, CodexSource, lastLimitsRecord, sessionAccountId, type CodexLogRecord } from './codex-source';
import { UsageHttpError } from './usage-errors';
import { SourceFailedError, SourceUnavailableError } from './usage-source';

const NOW = Date.parse('2026-11-29T12:00:00Z');

function codex(read: () => Promise<CodexRead>, installed = true) {
  return new CodexSource({ findCodex: () => (installed ? 'codex' : null), read, now: () => NOW });
}

async function unavailable(promise: Promise<unknown>) {
  const err = await promise.then(
    () => null,
    (e: unknown) => e,
  );
  assert.ok(err instanceof SourceUnavailableError, `expected SourceUnavailableError, got ${String(err)}`);
  return err.status;
}

test('CodexSource: signed in with ChatGPT → the limits, labelled with the account and the plan', async () => {
  const source = codex(async () => ({ account: realAccount, limits: realLimits, version: '0.171.0' }));
  const snap = await source.fetch();
  assert.equal(snap.source, 'codex');
  assert.equal(snap.account?.email, 'ada@example.com');
  assert.equal(snap.plan, 'Plus');
  assert.equal(source.version, '0.171.0');
});

test('CodexSource: no Codex, not signed in, an API key — each unavailable with its own reason', async () => {
  const missing = await unavailable(codex(async () => assert.fail('never runs'), false).fetch());
  assert.equal(missing.kind, 'no-credentials');
  assert.match(missing.message ?? '', /isn’t installed/);

  const signedOut = await unavailable(codex(async () => ({ account: { account: null, requiresOpenaiAuth: true }, limits: null, version: null })).fetch());
  assert.deepEqual([signedOut.kind, signedOut.reason], ['no-credentials', undefined]);

  const apiKey = await unavailable(codex(async () => ({ account: { account: { type: 'apiKey' } }, limits: null, version: null })).fetch());
  assert.deepEqual([apiKey.kind, apiKey.reason], ['no-credentials', 'api-key']);
});

test('CodexSource: Codex’s own errors become the right card state', async () => {
  const failWith = (err: Error) => codex(() => Promise.reject(err)).fetch().catch((e: unknown) => e);
  assert.ok((await failWith(new CodexRpcError('unexpected status 429 Too Many Requests'))) instanceof UsageHttpError);

  const ended = await failWith(new CodexRpcError('Your access token could not be refreshed because your refresh token was already used. Please log out and sign in again.'));
  assert.ok(ended instanceof SourceUnavailableError);
  assert.deepEqual([ended.status.kind, ended.status.reason], ['token-expired', 'sign-in-ended']);

  const offline = await failWith(new CodexRpcError('failed to fetch codex rate limits: error sending request for url (https://chatgpt.com/backend-api/wham/usage)'));
  assert.ok(offline instanceof SourceFailedError);
  assert.equal(offline.status.kind, 'network-error');
  assert.match(offline.status.message ?? '', /OpenAI/);

  const old = await failWith(new CodexRpcError('Method not found', -32601));
  assert.ok(old instanceof SourceUnavailableError, 'a Codex too old for the request: Auto goes on to the logs');
  assert.match(old.status.message ?? '', /too old/);

  const other = await failWith(new CodexRpcError('something new'));
  assert.ok(other instanceof SourceFailedError);
  assert.deepEqual([other.status.kind, other.status.message], ['error', 'Codex: something new']);

  const silent = await failWith(new CodexRpcError('Codex didn’t answer within 45 s'));
  assert.equal((silent as SourceFailedError).status.kind, 'error', 'a hung Codex is not "offline"');

  // Codex's workspace routing check with OpenAI (D117): its own words, and what usually causes it.
  const routing = await failWith(new CodexRpcError('workspace routing discovery failed', -32603));
  assert.ok(routing instanceof SourceFailedError);
  assert.equal(routing.status.kind, 'error');
  assert.match(routing.status.message ?? '', /^Codex can’t check this account with ChatGPT \(“workspace routing discovery failed”\)\. A VPN, proxy or antivirus/);
  const routingEnded = await failWith(new CodexRpcError('workspace routing discovery unauthorized (401)'));
  assert.equal((routingEnded as SourceUnavailableError).status.kind, 'token-expired', 'its 401 is a sign-in that ended');
  const routingSlow = await failWith(new CodexRpcError('workspace routing discovery timed out'));
  assert.equal((routingSlow as SourceFailedError).status.kind, 'network-error', 'its time-out is no connection');
});

test('isCodexAccountCheckError: Codex’s workspace routing errors, nothing else', () => {
  for (const message of [
    'workspace routing discovery failed',
    'selected workspace missing from routing discovery',
    'failed to load workspace requirements: request failed',
    'account/read failed: workspace routing discovery failed (code -32603)',
  ]) {
    assert.ok(isCodexAccountCheckError(message), message);
  }
  for (const message of [null, '', 'cancelled', 'timed out', 'Codex ended', 'Sign in to a government workspace to use the configured government backend.']) {
    assert.ok(!isCodexAccountCheckError(message), String(message));
  }
});

test('classifyCodexError keeps errors that already know what they mean', () => {
  const known = new UsageHttpError(429, 60);
  assert.equal(classifyCodexError(known), known);
});

function logs(record: CodexLogRecord | null, options: { expected?: string | null; logsOnly?: boolean } = {}) {
  return new CodexLogsSource({
    readLatest: async () => record,
    expectedAccountId: () => options.expected ?? null,
    logsOnly: () => options.logsOnly ?? false,
    now: () => NOW,
  });
}

const RECORD: CodexLogRecord = { limits: sessionLog.lines[1]!.payload.rate_limits, at: NOW - 5 * 60_000, accountId: 'acct-1' };

test('CodexLogsSource: a fresh record of the same account → the limits, as of when Codex wrote them', async () => {
  const snap = await logs(RECORD, { expected: 'acct-1' }).fetch({ shownFetchedAt: null });
  assert.equal(snap.source, 'codex-logs');
  assert.equal(snap.fetchedAt, new Date(RECORD.at).toISOString());
  assert.deepEqual(snap.meters.map((m) => m.percent), [6, 17]);
});

test('CodexLogsSource: nothing written, another account, too old, older than what is shown → unavailable', async () => {
  assert.equal((await unavailable(logs(null).fetch({ shownFetchedAt: null }))).kind, 'desktop-unavailable');
  assert.match((await unavailable(logs(RECORD, { expected: 'acct-2' }).fetch({ shownFetchedAt: null }))).message ?? '', /another ChatGPT account/);
  const old = { ...RECORD, at: NOW - CODEX_LOGS_AUTO_MAX_AGE_MS - 1 };
  await unavailable(logs(old).fetch({ shownFetchedAt: null }));
  assert.equal((await logs(old, { logsOnly: true }).fetch({ shownFetchedAt: null })).source, 'codex-logs', 'logs-only mode shows older records (as of …)');
  await unavailable(logs(RECORD).fetch({ shownFetchedAt: NOW - 60_000 }));
});

test('CodexLogsSource: an unknown account on either side is accepted (if-known, like D51)', async () => {
  assert.equal((await logs({ ...RECORD, accountId: null }, { expected: 'acct-1' }).fetch({ shownFetchedAt: null })).source, 'codex-logs');
  assert.equal((await logs(RECORD, { expected: null }).fetch({ shownFetchedAt: null })).source, 'codex-logs');
});

test('lastLimitsRecord: the last token_count with rate_limits, read from the end; cut and null records skipped', () => {
  const [meta, event] = sessionLog.lines;
  const later = { ...event, timestamp: '2026-11-28T10:00:00.000Z', payload: { ...event!.payload, rate_limits: null } };
  const text = [JSON.stringify(meta), JSON.stringify(event), JSON.stringify(later), '{"timestamp":"2026-11-28T10:01:00Z","payload":{"rate_limits":{"prim'].join('\n');
  const found = lastLimitsRecord(text);
  assert.equal(found?.at, Date.parse('2026-11-28T09:43:53.966Z'));
  assert.equal((found?.limits as { limit_id?: string }).limit_id, 'codex');
  assert.equal(lastLimitsRecord(JSON.stringify(meta)), null);
});

test('sessionAccountId: from session_meta, also when the line is cut after the id', () => {
  const line = JSON.stringify(sessionLog.lines[0]);
  assert.equal(sessionAccountId(line), '00000000-0000-4000-8000-0000000000c1');
  assert.equal(sessionAccountId(line.slice(0, line.indexOf('"session_id"'))), '00000000-0000-4000-8000-0000000000c1');
  assert.equal(sessionAccountId(JSON.stringify(sessionLog.lines[1])), null);
  assert.equal(sessionAccountId('not json'), null);
});
