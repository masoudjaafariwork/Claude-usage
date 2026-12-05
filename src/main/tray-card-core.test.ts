import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatClock } from '../shared/format';
import type { AppState, UsageSnapshot } from '../shared/types';
import {
  CARD_GAP,
  TRAY_CARD_MAX_HEIGHT,
  TRAY_CARD_MAX_WIDTH,
  cardHolds,
  cardStatus,
  resetText,
  trayCardBounds,
  trayCardLimits,
  trayCardState,
  trayTooltip,
} from './tray-card-core';

const NOW = new Date('2026-12-05T12:00:00Z');
const inMs = (ms: number) => new Date(NOW.getTime() + ms).toISOString();
const HOUR = 3_600_000;

function snapshot(over: Partial<UsageSnapshot> = {}): UsageSnapshot {
  return {
    fetchedAt: '2026-12-05T11:58:00Z',
    plan: 'Max 20×',
    account: { email: 'ada@example.com', name: null, organization: null },
    meters: [
      { id: 'session', group: 'session', label: 'Current session', percent: 42.4, severity: 'normal', resetsAt: inMs(2 * HOUR + 17 * 60_000), isActive: false },
      { id: 'weekly_all', group: 'weekly', label: 'Weekly · All models', percent: 91, severity: 'critical', resetsAt: inMs(4 * 24 * HOUR), isActive: true },
    ],
    breakdown: [],
    spend: null,
    source: 'claude-code',
    ...over,
  };
}

function appState(over: Partial<AppState> = {}): AppState {
  return {
    snapshot: snapshot(),
    status: { kind: 'ok' },
    refreshing: false,
    view: { compact: false, opacity: 1, compactHidden: [], locked: false, unlockShortcut: null, showAccount: true },
    provider: 'claude',
    sourceMode: 'auto',
    selectedAccount: null,
    noAccount: false,
    claudeCode: { installed: true, renewing: false, unreachable: false, signInEnded: false, signingIn: false },
    codex: { installed: true, signingIn: false },
    canClose: true,
    updateReady: false,
    forecast: {},
    ...over,
  };
}

test('trayCardState: a block per window, every limit with its reset time (D108)', () => {
  const card = trayCardState(
    [
      { state: appState(), name: 'ada@example.com' },
      { state: appState({ provider: 'codex', snapshot: snapshot({ plan: 'Pro', source: 'codex' }) }), name: 'bob@example.com' },
    ],
    true,
  );
  assert.equal(card.updateReady, true);
  assert.equal(card.accounts.length, 2);
  const [claude, chatgpt] = card.accounts;
  assert.deepEqual(
    { provider: claude!.provider, name: claude!.name, plan: claude!.plan, status: claude!.status, staleSince: claude!.staleSince },
    { provider: 'claude', name: 'ada@example.com', plan: 'Max 20×', status: null, staleSince: null },
  );
  assert.deepEqual(
    claude!.meters.map((m) => [m.label, m.percent, m.severity, m.resetsAt, m.detail]),
    [
      ['Current session', 42.4, 'normal', inMs(2 * HOUR + 17 * 60_000), null],
      ['Weekly · All models', 91, 'critical', inMs(4 * 24 * HOUR), null],
    ],
  );
  assert.equal(chatgpt!.provider, 'codex');
  assert.equal(chatgpt!.plan, 'Pro');
});

test('trayCardState: extra usage is a row of its own, with the amounts instead of a reset time', () => {
  const spend = { enabled: true, percent: 40.5, severity: 'normal' as const, used: '£40.53', limit: '£100.00' };
  const [account] = trayCardState([{ state: appState({ snapshot: snapshot({ spend }) }), name: 'ada@example.com' }], false).accounts;
  const last = account!.meters.at(-1)!;
  assert.deepEqual([last.label, last.percent, last.resetsAt, last.detail], ['Extra usage', 40.5, null, '£40.53 of £100.00']);
  const off = trayCardState([{ state: appState({ snapshot: snapshot({ spend: { ...spend, enabled: false } }) }), name: 'x' }], false);
  assert.equal(off.accounts[0]!.meters.length, 2, 'not while extra usage is off');
});

test('trayCardState: old numbers are marked with when they were fetched; a window without an account has none', () => {
  const offline = trayCardState([{ state: appState({ status: { kind: 'network-error' } }), name: 'ada@example.com' }], false).accounts[0]!;
  assert.deepEqual([offline.status, offline.tone, offline.staleSince], ['Offline', 'warning', '2026-12-05T11:58:00Z']);
  assert.equal(offline.meters.length, 2, 'the old numbers stay (faded on the card)');

  const loading = trayCardState([{ state: appState({ status: { kind: 'loading' } }), name: 'a' }], false).accounts[0]!;
  assert.deepEqual([loading.status, loading.tone, loading.staleSince], ['Loading…', 'info', null]);

  const none = trayCardState([{ state: appState({ noAccount: true, snapshot: null, status: { kind: 'no-credentials' } }), name: null }], false).accounts[0]!;
  assert.deepEqual([none.name, none.meters, none.status, none.tone], [null, [], 'Not signed in — sign in from the menu', 'info']);
});

test('cardStatus: a few words per status, renewing and signing in as information', () => {
  const expired = appState({ status: { kind: 'token-expired', reason: 'expired' } });
  assert.deepEqual(cardStatus(expired), { status: 'Sign-in expired', tone: 'warning' });
  assert.deepEqual(cardStatus({ ...expired, claudeCode: { ...expired.claudeCode, renewing: true } }), { status: 'Renewing sign-in…', tone: 'info' });
  // The renewal couldn't reach Anthropic: the network's problem, not the sign-in's (D111).
  assert.deepEqual(cardStatus({ ...expired, claudeCode: { ...expired.claudeCode, unreachable: true } }), { status: 'Offline', tone: 'warning' });
  assert.deepEqual(cardStatus(appState({ claudeCode: { installed: true, renewing: false, unreachable: false, signInEnded: false, signingIn: true } })), {
    status: 'Signing in…',
    tone: 'info',
  });
  assert.equal(cardStatus(appState({ provider: 'codex', status: { kind: 'desktop-unavailable' } })).status, 'No recent Codex logs');
  assert.equal(cardStatus(appState({ status: { kind: 'desktop-unavailable' } })).status, 'No recent Claude Desktop data');
  assert.equal(cardStatus(appState({ status: { kind: 'error' } })).tone, 'error');
});

test('resetText: the time left and the clock time of a reset', () => {
  const at = inMs(2 * HOUR + 17 * 60_000);
  assert.equal(resetText(at, NOW), `in 2h 17m · ${formatClock(new Date(at), NOW)}`);
  assert.equal(resetText(inMs(-60_000), NOW), 'reset', 'passed: no clock time');
  assert.equal(resetText(null, NOW), null);
  assert.equal(resetText('not a date', NOW), null);
});

test('trayTooltip (Linux): a line per account and per limit, with its reset time', () => {
  const card = trayCardState(
    [
      { state: appState({ status: { kind: 'network-error' } }), name: 'ada@example.com' },
      { state: appState({ noAccount: true, snapshot: null }), name: null },
    ],
    true,
  );
  const session = inMs(2 * HOUR + 17 * 60_000);
  const weekly = inMs(4 * 24 * HOUR);
  assert.equal(
    trayTooltip(card, NOW),
    [
      'Claude Usage',
      'Claude · ada@example.com — Max 20× (offline)',
      `  Current session: 42% · resets in 2h 17m · ${formatClock(new Date(session), NOW)}`,
      `  Weekly · All models: 91% · resets in 4d · ${formatClock(new Date(weekly), NOW)}`,
      'Claude · no account (not signed in — sign in from the menu)',
      'Update ready — see the menu',
    ].join('\n'),
  );
});

// A 1920 × 1080 display with a 48 px taskbar at the bottom.
const AREA = { x: 0, y: 0, width: 1920, height: 1032 };
const SIZE = { width: 360, height: 240 };

test('trayCardBounds: above a bottom taskbar, centred on the icon, kept inside the screen', () => {
  const icon = { x: 1700, y: 1044, width: 24, height: 24 };
  assert.deepEqual(trayCardBounds(icon, SIZE, AREA), { x: 1532, y: 1032 - CARD_GAP - 240, ...SIZE });
  const nearCorner = { x: 1880, y: 1044, width: 24, height: 24 };
  assert.equal(trayCardBounds(nearCorner, SIZE, AREA).x, 1920 - CARD_GAP - 360, 'pulled in from the right edge');
});

test('trayCardBounds: below a top bar (macOS), beside a left or right taskbar', () => {
  const menuBarArea = { x: 0, y: 25, width: 1440, height: 875 };
  assert.deepEqual(trayCardBounds({ x: 1200, y: 0, width: 22, height: 24 }, SIZE, menuBarArea), { x: 1031, y: 25 + CARD_GAP, ...SIZE });
  const rightBar = { x: 0, y: 0, width: 1872, height: 1080 };
  assert.deepEqual(trayCardBounds({ x: 1884, y: 900, width: 24, height: 24 }, SIZE, rightBar), { x: 1872 - CARD_GAP - 360, y: 792, ...SIZE });
  const leftBar = { x: 48, y: 0, width: 1872, height: 1080 };
  assert.equal(trayCardBounds({ x: 12, y: 100, width: 24, height: 24 }, SIZE, leftBar).x, 48 + CARD_GAP);
});

test('trayCardBounds: an icon inside the work area (overflow flyout, auto-hide) gets it above, or below without room', () => {
  const flyout = { x: 1500, y: 950, width: 24, height: 24 };
  assert.deepEqual(trayCardBounds(flyout, SIZE, AREA), { x: 1332, y: 950 - CARD_GAP - 240, ...SIZE });
  const high = { x: 900, y: 100, width: 24, height: 24 };
  assert.equal(trayCardBounds(high, SIZE, AREA).y, 124 + CARD_GAP, 'no room above: below the icon');
  const cursor = { x: 600, y: 700, width: 0, height: 0 };
  assert.deepEqual(trayCardBounds(cursor, SIZE, AREA), { x: 420, y: 700 - CARD_GAP - 240, ...SIZE });
});

test('trayCardBounds: a card taller than the screen keeps its top on it', () => {
  const small = { x: 0, y: 0, width: 800, height: 200 };
  const bounds = trayCardBounds({ x: 700, y: 210, width: 24, height: 24 }, SIZE, small);
  assert.equal(bounds.y, CARD_GAP);
});

test('trayCardLimits: capped on a big screen, the work area less the gaps on a small one or at a large Size', () => {
  assert.deepEqual(trayCardLimits(AREA, 1), { maxWidth: TRAY_CARD_MAX_WIDTH, maxHeight: TRAY_CARD_MAX_HEIGHT });
  // 1366 × 768 at 150 % display scaling: 911 × 512 DIPs, 40 of them the taskbar.
  const laptop = { x: 0, y: 0, width: 911, height: 472 };
  assert.deepEqual(trayCardLimits(laptop, 1), { maxWidth: TRAY_CARD_MAX_WIDTH, maxHeight: 472 - 2 * CARD_GAP });
  // At Size 150 % every CSS pixel takes 1.5 DIPs: the card, × 1.5, still fits.
  const zoomed = trayCardLimits(laptop, 1.5);
  assert.deepEqual(zoomed, { maxWidth: 520, maxHeight: Math.floor((472 - 2 * CARD_GAP) / 1.5) });
  assert.ok(Math.ceil(zoomed.maxHeight * 1.5) <= laptop.height - 2 * CARD_GAP);
  // A narrow portrait screen at Size 130 %: the width is limited too.
  assert.equal(trayCardLimits({ x: 0, y: 0, width: 400, height: 900 }, 1.3).maxWidth, Math.floor((400 - 2 * CARD_GAP) / 1.3));
});

test('trayCardLimits: a card at its limits, placed, lies inside the work area', () => {
  for (const zoom of [0.9, 1, 1.15, 1.3, 1.5]) {
    const area = { x: 0, y: 0, width: 1280, height: 400 };
    const { maxWidth, maxHeight } = trayCardLimits(area, zoom);
    const size = { width: Math.ceil(maxWidth * zoom - 0.01), height: Math.ceil(maxHeight * zoom - 0.01) };
    const bounds = trayCardBounds({ x: 1200, y: 410, width: 24, height: 24 }, size, area);
    assert.ok(bounds.y >= area.y + CARD_GAP && bounds.y + bounds.height <= area.y + area.height - CARD_GAP, `zoom ${zoom}`);
  }
});

test('cardHolds: on the icon, on the card and in the gap between them; not beside them', () => {
  const icon = { x: 1700, y: 1044, width: 24, height: 24 };
  const card = trayCardBounds(icon, SIZE, AREA); // above the taskbar, CARD_GAP over the work area's edge
  assert.equal(cardHolds({ x: 1710, y: 1050 }, icon, card), true, 'on the icon');
  assert.equal(cardHolds({ x: 1600, y: 900 }, icon, card), true, 'on the card');
  assert.equal(cardHolds({ x: 1712, y: 1032 - 3 }, icon, card), true, 'crossing the gap from the icon');
  assert.equal(cardHolds({ x: 1712, y: 1040 }, icon, card), true, 'the taskbar just above the icon');
  assert.equal(cardHolds({ x: 1650, y: 1060 }, icon, card), false, 'another tray icon');
  assert.equal(cardHolds({ x: 1000, y: 900 }, icon, card), false, 'the desktop beside the card');
  assert.equal(cardHolds({ x: 1600, y: card.y - 40 }, icon, card), false, 'above it');

  // Beside a right-hand taskbar: the strip runs sideways, as high as the icon.
  const rightBar = { x: 0, y: 0, width: 1872, height: 1080 };
  const sideIcon = { x: 1884, y: 900, width: 24, height: 24 };
  const sideCard = trayCardBounds(sideIcon, SIZE, rightBar);
  assert.equal(cardHolds({ x: 1878, y: 910 }, sideIcon, sideCard), true, 'between the card and the icon');
  assert.equal(cardHolds({ x: 1890, y: 960 }, sideIcon, sideCard), false, 'another icon below it');
});
