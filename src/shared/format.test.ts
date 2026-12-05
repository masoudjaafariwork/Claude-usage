import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ClaudeCodeView, LimitMeter, Status } from './types';
import { claudeCodeAction, codexAction, compactMeters, formatAgo, formatApprox, formatClock, formatDuration, initials, resetCountdown, shortenEmail } from './format';

test('claudeCodeAction: install / sign in / nothing (Phase 8, D106)', () => {
  const view = (overrides: Partial<ClaudeCodeView> = {}): ClaudeCodeView => ({
    installed: true,
    renewing: false,
    unreachable: false,
    signInEnded: false,
    signingIn: false,
    ...overrides,
  });
  const expired: Status = { kind: 'token-expired', reason: 'expired' };
  assert.equal(claudeCodeAction({ kind: 'no-credentials' }, view()), 'sign-in');
  assert.equal(claudeCodeAction({ kind: 'no-credentials' }, view({ installed: false })), 'install');
  assert.equal(claudeCodeAction({ kind: 'no-credentials', reason: 'free-plan' }, view()), 'sign-in', 'with another account');
  assert.equal(claudeCodeAction(expired, view()), 'sign-in', 'the background renewal did not bring it back (D106)');
  assert.equal(claudeCodeAction({ kind: 'token-expired', reason: 'rejected' }, view()), 'sign-in');
  assert.equal(claudeCodeAction(expired, view({ renewing: true })), null, 'it is renewing right now');
  assert.equal(claudeCodeAction(expired, view({ signInEnded: true })), 'sign-in');
  // Anthropic couldn't be reached: the card shows no button then, but the menu keeps *Sign in* (D111).
  assert.equal(claudeCodeAction(expired, view({ unreachable: true })), 'sign-in');
  assert.equal(claudeCodeAction({ kind: 'token-expired', reason: 'sign-in-ended' }, view()), 'sign-in');
  assert.equal(claudeCodeAction({ kind: 'token-expired', reason: 'sign-in-ended' }, view({ installed: false })), 'install');
  // An old sign-in outlived Claude Code (its folder stays when Claude Code is removed): Open Claude
  // Code could only show the setup page, so offer the install (D72).
  assert.equal(claudeCodeAction(expired, view({ installed: false })), 'install');
  assert.equal(claudeCodeAction({ kind: 'token-expired', reason: 'rejected' }, view({ installed: false })), 'install');
  for (const kind of ['ok', 'loading', 'rate-limited', 'network-error', 'error', 'desktop-unavailable'] as const) {
    assert.equal(claudeCodeAction({ kind }, view()), null, kind);
  }
});

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

test('formatDuration', () => {
  assert.equal(formatDuration(10_000), '<1m');
  assert.equal(formatDuration(42 * MIN), '42m');
  assert.equal(formatDuration(3 * HOUR), '3h');
  assert.equal(formatDuration(3 * HOUR + 12 * MIN), '3h 12m');
  assert.equal(formatDuration(2 * DAY), '2d');
  assert.equal(formatDuration(4 * DAY + 17 * HOUR + 20 * MIN), '4d 17h');
});

test('formatApprox rounds to 5 minutes', () => {
  assert.equal(formatApprox(30_000), '~5m');
  assert.equal(formatApprox(7 * MIN), '~5m');
  assert.equal(formatApprox(8 * MIN), '~10m');
  assert.equal(formatApprox(HOUR + 18 * MIN), '~1h 20m');
  assert.equal(formatApprox(HOUR + 58 * MIN), '~2h');
  assert.equal(formatApprox(2 * DAY + 5 * HOUR + 3 * MIN), '~2d 5h');
});

test('formatClock picks today / tomorrow / weekday / date', () => {
  const now = new Date(2026, 8, 23, 10, 0); // Wed 23 Sep 2026, local time
  assert.equal(formatClock(new Date(2026, 8, 23, 14, 32), now), '14:32');
  assert.equal(formatClock(new Date(2026, 8, 24, 9, 5), now), 'tomorrow 09:05');
  assert.equal(formatClock(new Date(2026, 8, 28, 19, 29), now), 'Mon 19:29');
  assert.equal(formatClock(new Date(2026, 9, 3, 19, 29), now), '3 Oct 19:29');
});

test('formatAgo', () => {
  const now = new Date(2026, 8, 23, 12, 0);
  const ago = (ms: number) => formatAgo(new Date(now.getTime() - ms), now);
  assert.equal(ago(10_000), 'just now');
  assert.equal(ago(60_000), '1 min ago');
  assert.equal(ago(25 * MIN), '25 min ago');
  assert.equal(ago(2 * HOUR + 10 * MIN), '2h ago');
  assert.equal(ago(3 * DAY), '3d ago');
});

test('compactMeters shows the session and every weekly limit that is not hidden', () => {
  const meter = (id: string, group: LimitMeter['group'], label: string, percent: number): LimitMeter => ({
    id,
    group,
    label,
    percent,
    severity: 'normal',
    resetsAt: null,
    isActive: false,
  });
  const meters = [
    meter('session', 'session', 'Current session', 11),
    meter('weekly_all', 'weekly', 'Weekly · All models', 83),
    meter('weekly_scoped:fable', 'weekly', 'Weekly · Fable', 37),
  ];
  const labels = (hidden: string[]) => compactMeters(meters, hidden).map((item) => `${item.label} ${item.meter.percent}`);
  // A per-model limit lower than the all-models one still shows (it used to be hidden).
  assert.deepEqual(labels([]), ['Session 11', 'Week 83', 'Fable 37']);
  assert.deepEqual(labels(['weekly_scoped:fable']), ['Session 11', 'Week 83']);
  assert.deepEqual(labels(['weekly_all']), ['Session 11', 'Fable 37']);
  // The session ring can't be hidden.
  assert.deepEqual(labels(['session', 'weekly_all', 'weekly_scoped:fable']), ['Session 11']);
});

test('resetCountdown: the pill’s time left until a limit resets (D99)', () => {
  const now = new Date(Date.UTC(2026, 10, 30, 12, 0));
  const at = (ms: number) => new Date(now.getTime() + ms).toISOString();
  assert.equal(resetCountdown(at(2 * HOUR + 14 * MIN), now), 'in 2h 14m');
  assert.equal(resetCountdown(at(4 * DAY + 17 * HOUR + 20 * MIN), now), 'in 4d 17h');
  assert.equal(resetCountdown(at(20_000), now), 'in <1m');
  // Passed, while the next poll hasn't brought the new window yet.
  assert.equal(resetCountdown(at(0), now), 'reset');
  assert.equal(resetCountdown(at(-5 * MIN), now), 'reset');
  // No session running yet, or a time that can't be read.
  assert.equal(resetCountdown(null, now), '—');
  assert.equal(resetCountdown('not a date', now), '—');
});

test('shortenEmail cuts the name part and keeps the domain', () => {
  assert.equal(shortenEmail('ada@example.com', 24), 'ada@example.com');
  assert.equal(shortenEmail('charlesbabbage1791@example.com', 24), 'charlesbabb…@example.com');
  assert.equal(shortenEmail('ada.lovelace@analytical-engines.example', 34), 'ada.lo…@analytical-engines.example');
  // No room for the domain, or no domain at all: plain cut at the end.
  assert.equal(shortenEmail(`a@${'x'.repeat(30)}.com`, 20), `a@${'x'.repeat(17)}…`);
  assert.equal(shortenEmail('averyveryverylongname', 10), 'averyvery…');
});

test('initials: first and last name, else the e-mail’s first letter', () => {
  assert.equal(initials('Ada Lovelace', 'ada@example.com'), 'AL');
  assert.equal(initials('Ada King Lovelace', null), 'AL');
  assert.equal(initials('  ', 'bob@example.com'), 'B');
  assert.equal(initials(null, null), '');
  assert.equal(initials('مسعود جعفری', null), 'مج');
});

test('codexAction: get Codex / sign in / nothing (Phase 12)', () => {
  const view = (installed: boolean, signingIn = false) => ({ installed, signingIn });
  const status = (kind: Status['kind'], reason?: Status['reason']): Status => ({ kind, ...(reason ? { reason } : {}) });
  assert.equal(codexAction(status('no-credentials'), view(false)), 'get');
  assert.equal(codexAction(status('no-credentials'), view(true)), 'sign-in');
  assert.equal(codexAction(status('no-credentials', 'api-key'), view(true)), 'sign-in');
  assert.equal(codexAction(status('token-expired', 'sign-in-ended'), view(true)), 'sign-in');
  assert.equal(codexAction(status('no-credentials'), view(true, true)), null, 'the browser sign-in is open already');
  assert.equal(codexAction(status('ok'), view(true)), null);
  assert.equal(codexAction(status('network-error'), view(true)), null);
});

test('compactMeters uses a meter’s own short label (ChatGPT’s "5h")', () => {
  const meter = (id: string, group: LimitMeter['group'], label: string, short?: string): LimitMeter => ({
    id,
    group,
    label,
    percent: 10,
    severity: 'normal',
    resetsAt: null,
    isActive: false,
    ...(short ? { short } : {}),
  });
  const items = compactMeters([meter('session', 'session', '5-hour limit', '5h'), meter('weekly_all', 'weekly', 'Weekly limit'), meter('codex_bucket:x:secondary', 'weekly', 'Spark · weekly', 'Spark')], []);
  assert.deepEqual(items.map((i) => i.label), ['5h', 'Week', 'Spark']);
});
