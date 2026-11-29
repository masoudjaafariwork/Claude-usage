import assert from 'node:assert/strict';
import { test } from 'node:test';
import realAccount from './fixtures/codex-account-2026-11.json';
import realLimits from './fixtures/codex-rate-limits-2026-11.json';
import sessionLog from './fixtures/codex-session-log-2026-11.json';
import { codexAccountInfo, formatCodexPlan, parseCodexAccount, parseCodexLogLimits, parseCodexRateLimits, shortModelName } from './codex-usage';
import { UsageParseError } from './usage-parse';

const NOW = new Date('2026-11-29T12:00:00Z');

test('Codex rate limits (real 0.171 answer): 5-hour session, weekly limit, plan, banked reset, account id', () => {
  const account = codexAccountInfo(parseCodexAccount(realAccount));
  const snap = parseCodexRateLimits(realLimits, NOW, account);
  assert.deepEqual(
    snap.meters.map((m) => [m.id, m.group, m.label, m.percent, m.short]),
    [
      ['session', 'session', '5-hour limit', 13, '5h'],
      ['weekly_all', 'weekly', 'Weekly limit', 56, undefined],
    ],
  );
  assert.equal(snap.meters[0]!.resetsAt, new Date(1795971178 * 1000).toISOString());
  assert.equal(snap.plan, 'Plus');
  assert.equal(snap.source, 'codex');
  assert.equal(snap.bankedResets, 1);
  assert.equal(snap.credits, null, 'no credits: nothing to show');
  assert.equal(snap.notice, null);
  assert.equal(snap.accountId, '00000000-0000-4000-8000-0000000000c1');
  assert.deepEqual(snap.account, { email: 'ada@example.com', name: null, organization: null });
  assert.equal(snap.fetchedAt, NOW.toISOString());
});

test('Codex rate limits: a per-model bucket becomes its own meters (weekly ring in the pill), main bucket first', () => {
  const spark = {
    limitId: 'codex_bengalfox',
    limitName: 'GPT-5.3-Codex-Spark',
    primary: { usedPercent: 4, windowDurationMins: 300, resetsAt: 1795971178 },
    secondary: { usedPercent: 22, windowDurationMins: 10080, resetsAt: 1796287442 },
  };
  const raw = { ...realLimits, rateLimitsByLimitId: { codex_bengalfox: spark, codex: realLimits.rateLimits } };
  const snap = parseCodexRateLimits(raw, NOW, null);
  assert.deepEqual(
    snap.meters.map((m) => [m.id, m.group, m.label, m.short]),
    [
      ['session', 'session', '5-hour limit', '5h'],
      ['weekly_all', 'weekly', 'Weekly limit', undefined],
      ['codex_bucket:codex_bengalfox:secondary', 'weekly', 'GPT-5.3-Codex-Spark · weekly', 'Spark'],
      ['codex_bucket:codex_bengalfox:primary', 'other', 'GPT-5.3-Codex-Spark · 5h', undefined], // not in the pill
    ],
  );
});

test('Codex rate limits: a bucket without a name gets one from its id', () => {
  const raw = { rateLimits: realLimits.rateLimits, rateLimitsByLimitId: { 'gpt-5.6-luna': { primary: { usedPercent: 9, windowDurationMins: 10080 } } } };
  const meter = parseCodexRateLimits(raw, NOW, null).meters.find((m) => m.id.startsWith('codex_bucket:'));
  assert.equal(meter?.label, 'GPT-5.6-Luna · weekly');
  assert.equal(meter?.group, 'weekly');
});

test('Codex rate limits: older Codex (rateLimits only), weekly-only plans, unknown window lengths', () => {
  const only = parseCodexRateLimits({ rateLimits: realLimits.rateLimits }, NOW, null);
  assert.deepEqual(only.meters.map((m) => m.id), ['session', 'weekly_all']);
  assert.equal(only.bankedResets, null);
  assert.equal(only.accountId, null);

  const weeklyOnly = parseCodexRateLimits({ rateLimits: { primary: null, secondary: { usedPercent: 40, windowDurationMins: 10080, resetsAt: null } } }, NOW, null);
  assert.deepEqual(weeklyOnly.meters.map((m) => [m.id, m.label, m.resetsAt]), [['weekly_all', 'Weekly limit', null]]);

  const unknown = parseCodexRateLimits({ rateLimits: { primary: { usedPercent: 3 }, secondary: { usedPercent: 7 } } }, NOW, null);
  assert.deepEqual(unknown.meters.map((m) => [m.id, m.label]), [
    ['session', 'Short-term limit'],
    ['weekly_all', 'Weekly limit'],
  ]);

  const odd = parseCodexRateLimits({ rateLimits: { primary: { usedPercent: 3, windowDurationMins: 120 }, secondary: { usedPercent: 7, windowDurationMins: 1440 * 30 } } }, NOW, null);
  assert.deepEqual(odd.meters.map((m) => m.label), ['2-hour limit', '30-day limit']);
});

test('Codex rate limits: credits, a workspace notice, the spend limit, severity from the percentage', () => {
  const raw = {
    rateLimits: {
      ...realLimits.rateLimits,
      primary: { usedPercent: 100, windowDurationMins: 300, resetsAt: 1795971178 },
      credits: { hasCredits: true, unlimited: false, balance: '1240.5' },
      rateLimitReachedType: 'workspace_member_credits_depleted',
      individualLimit: { limit: '50', used: '40', remainingPercent: 20, resetsAt: 1796287442 },
    },
  };
  const snap = parseCodexRateLimits(raw, NOW, null);
  assert.deepEqual(snap.credits, { balance: '1240.5', unlimited: false });
  assert.equal(snap.notice, 'Your credits in this workspace are used up.');
  assert.equal(snap.meters[0]!.severity, 'critical');
  const spend = snap.meters.find((m) => m.id === 'codex_spend_control');
  assert.deepEqual([spend?.percent, spend?.group], [80, 'other']);

  const unlimited = parseCodexRateLimits({ rateLimits: { ...realLimits.rateLimits, credits: { hasCredits: false, unlimited: true, balance: null } } }, NOW, null);
  assert.deepEqual(unlimited.credits, { balance: null, unlimited: true });
});

test('Codex rate limits: nothing usable is a parse error (the service reports it, it never shows zeros)', () => {
  assert.throws(() => parseCodexRateLimits(null, NOW, null), UsageParseError);
  assert.throws(() => parseCodexRateLimits({ rateLimits: { primary: { usedPercent: 'x' } } }, NOW, null), UsageParseError);
  assert.throws(() => parseCodexRateLimits({}, NOW, null), UsageParseError);
});

test('Codex account/read: e-mail, plan and workspace; not signed in and API keys', () => {
  assert.deepEqual(parseCodexAccount(realAccount), { type: 'chatgpt', email: 'ada@example.com', planType: 'plus', workspaceName: null });
  assert.deepEqual(parseCodexAccount({ account: null, requiresOpenaiAuth: true }), { type: null, email: null, planType: null, workspaceName: null });
  assert.equal(parseCodexAccount({ account: { type: 'apiKey' } }).type, 'apiKey');
  assert.deepEqual(codexAccountInfo({ type: 'chatgpt', email: 'a@b.example', planType: 'team', workspaceName: 'Analytical Engines' }), {
    email: 'a@b.example',
    name: null,
    organization: 'Analytical Engines',
  });
  assert.equal(codexAccountInfo({ type: 'apiKey', email: null, planType: null, workspaceName: null }), null);
});

test('Codex session log record (snake_case, real 0.171 line) → the same meters, from the logs', () => {
  const event = sessionLog.lines[1]!;
  const snap = parseCodexLogLimits(event.payload.rate_limits, new Date(event.timestamp), 'acct');
  assert.deepEqual(snap.meters.map((m) => [m.id, m.label, m.percent]), [
    ['session', '5-hour limit', 6],
    ['weekly_all', 'Weekly limit', 17],
  ]);
  assert.equal(snap.source, 'codex-logs');
  assert.equal(snap.plan, 'Plus');
  assert.equal(snap.fetchedAt, '2026-11-28T09:43:53.966Z');
  assert.equal(snap.accountId, 'acct');
  assert.equal(snap.bankedResets, null);
});

test('shortModelName: the last word, unless that is a number', () => {
  assert.equal(shortModelName('GPT-5.3-Codex-Spark'), 'Spark');
  assert.equal(shortModelName('GPT-5.6 Luna'), 'Luna');
  assert.equal(shortModelName('GPT-5'), 'GPT-5');
  assert.equal(shortModelName('o3'), 'o3');
});

test('ChatGPT plan names', () => {
  assert.equal(formatCodexPlan('plus'), 'Plus');
  assert.equal(formatCodexPlan('prolite'), 'Pro Lite');
  assert.equal(formatCodexPlan('self_serve_business_usage_based'), 'Business');
  assert.equal(formatCodexPlan('edu_pro'), 'Edu Pro');
  assert.equal(formatCodexPlan('some_new_plan'), 'Some new plan');
  assert.equal(formatCodexPlan('unknown'), null);
  assert.equal(formatCodexPlan(null), null);
});
