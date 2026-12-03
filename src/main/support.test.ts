// Tests for the small pure helpers: credentials parsing, settings sanitizing, snapshot cache,
// Retry-After, PNG icons.
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { inflateSync } from 'node:zlib';
import { accountInfo, isSignedOutCredentials, parseClaudeCodeAccount, parseCredentials } from './credentials';
import { DEFAULT_SETTINGS, sanitizeSettings, stepScale } from './settings';
import { loadSnapshot } from './snapshot-cache';
import { BRAND_RGB, CODEX_BRAND_RGB, encodePng, renderDot, renderRing } from './tray-icon';
import { parseRetryAfter } from './usage-errors';

test('parseCredentials extracts the Claude Code OAuth block', () => {
  const text = JSON.stringify({
    mcpOAuth: { other: 'ignored' },
    claudeAiOauth: { accessToken: 'abc', refreshToken: 'r', expiresAt: 123, refreshTokenExpiresAt: 1_790_000_000_000, subscriptionType: 'max', rateLimitTier: 't' },
  });
  assert.deepEqual(parseCredentials(text, 'file'), {
    accessToken: 'abc',
    expiresAt: 123,
    refreshTokenExpiresAt: 1_790_000_000_000,
    subscriptionType: 'max',
    rateLimitTier: 't',
    source: 'file',
  });
});

test('parseCredentials rejects missing or malformed data', () => {
  assert.equal(parseCredentials('not json', 'file'), null);
  assert.equal(parseCredentials('{}', 'file'), null);
  assert.equal(parseCredentials(JSON.stringify({ claudeAiOauth: { accessToken: '' } }), 'file'), null);
  assert.equal(parseCredentials(JSON.stringify({ claudeAiOauth: { accessToken: 'x' } }), 'keychain')?.expiresAt, null);
  assert.equal(parseCredentials(JSON.stringify({ claudeAiOauth: { accessToken: 'x' } }), 'keychain')?.refreshTokenExpiresAt, null);
});

test('isSignedOutCredentials: Claude Code emptied its tokens (it signed the account out) — not the same as no sign-in', () => {
  const block = (accessToken: unknown) => JSON.stringify({ claudeAiOauth: { accessToken, refreshToken: '', expiresAt: 1, scopes: [] } });
  assert.equal(isSignedOutCredentials(block('')), true);
  assert.equal(parseCredentials(block(''), 'file'), null, 'and it is no usable sign-in');
  assert.equal(isSignedOutCredentials(block('abc')), false);
  assert.equal(isSignedOutCredentials('{}'), false);
  assert.equal(isSignedOutCredentials('not json'), false);
  assert.equal(isSignedOutCredentials('null'), false);
});

test('parseCredentials reads the sign-in end in milliseconds, also when it is given in seconds', () => {
  const at = (value: unknown) => parseCredentials(JSON.stringify({ claudeAiOauth: { accessToken: 'x', refreshTokenExpiresAt: value } }), 'file')?.refreshTokenExpiresAt;
  assert.equal(at(1_790_000_000), 1_790_000_000_000);
  assert.equal(at(1_790_000_000_000), 1_790_000_000_000);
  assert.equal(at('soon'), null);
  assert.equal(at(-5), null);
});

test('parseClaudeCodeAccount reads oauthAccount from .claude.json', () => {
  const text = JSON.stringify({
    numStartups: 3,
    oauthAccount: {
      accountUuid: 'a-1',
      emailAddress: 'ada@example.com',
      displayName: 'Ada Lovelace',
      organizationUuid: 'org-1',
      organizationName: "ada@example.com's Organization",
      organizationRole: 'admin',
    },
  });
  assert.deepEqual(parseClaudeCodeAccount(text), {
    email: 'ada@example.com',
    name: 'Ada Lovelace',
    orgName: "ada@example.com's Organization",
    orgUuid: 'org-1',
  });
  assert.equal(parseClaudeCodeAccount('not json'), null);
  assert.equal(parseClaudeCodeAccount('{}'), null, 'signed out: no oauthAccount');
  assert.equal(parseClaudeCodeAccount(JSON.stringify({ oauthAccount: { emailAddress: '' } })), null);
});

test('accountInfo leaves out the personal org name but keeps a team org', () => {
  const ada = { email: 'ada@example.com', name: 'Ada Lovelace', orgUuid: 'org-1' };
  assert.deepEqual(accountInfo({ ...ada, orgName: "ada@example.com's Organization" }), {
    email: 'ada@example.com',
    name: 'Ada Lovelace',
    organization: null,
  });
  assert.equal(accountInfo({ ...ada, orgName: "Ada Lovelace's Organization" })?.organization, null);
  assert.equal(accountInfo({ ...ada, orgName: 'Analytical Engines Ltd' })?.organization, 'Analytical Engines Ltd');
  assert.equal(accountInfo({ email: null, name: null, orgName: 'Team', orgUuid: 'org-1' }), null, 'nobody to show');
  assert.equal(accountInfo(null), null);
});

test('sanitizeSettings fills defaults and clamps values', () => {
  assert.deepEqual(sanitizeSettings(undefined), DEFAULT_SETTINGS);
  const s = sanitizeSettings({ windows: [{ position: { x: 10.4, y: 'bad' }, compact: true }], opacity: 5, refreshIntervalSec: 5 });
  assert.deepEqual(s.windows, [{ account: null, position: null, compact: true, desktops: null }]);
  assert.equal(s.opacity, 1);
  assert.equal(s.refreshIntervalSec, 60);
  assert.deepEqual(sanitizeSettings({ windows: [{ position: { x: 10.4, y: -20.6 } }] }).windows[0]?.position, { x: 10, y: -21 });
});

test('sanitizeSettings: one window per account folder, at most one without an account, at least one (Phase 7, D104)', () => {
  assert.deepEqual(DEFAULT_SETTINGS.windows, [{ account: null, position: null, compact: false, desktops: null }]);
  const claudeCodeDirs = ['D:\\Revaal\\claude-config', 'E:\\work'];
  const s = sanitizeSettings({
    claudeCodeDirs,
    windows: [
      { account: 'E:\\work', position: { x: 1, y: 2 }, compact: true },
      { account: null },
      { account: 'E:\\work', position: { x: 9, y: 9 } }, // a second window for the same account
      { account: 'F:\\removed' }, // not an added folder: no account, and a window without one is there already
      'junk',
    ],
  });
  assert.deepEqual(s.windows, [
    { account: 'E:\\work', position: { x: 1, y: 2 }, compact: true, desktops: null },
    { account: null, position: null, compact: false, desktops: null },
  ]);
  assert.deepEqual(sanitizeSettings({ windows: [] }).windows, DEFAULT_SETTINGS.windows);
  assert.deepEqual(sanitizeSettings({ windows: [{ account: 'F:\\removed', compact: true }] }).windows, [
    { account: null, position: null, compact: true, desktops: null },
  ]);
});

test('sanitizeSettings: settings from before Phase 7 (one window) become the first window', () => {
  const old = { position: { x: 1500, y: 20 }, compact: true, claudeCodeDirs: ['E:\\work'], claudeCodeDir: 'E:\\work' };
  const s = sanitizeSettings(old);
  assert.deepEqual(s.windows, [{ account: 'E:\\work', position: { x: 1500, y: 20 }, compact: true, desktops: null }]);
  assert.ok(!('position' in s) && !('compact' in s) && !('claudeCodeDir' in s), 'the old keys are gone');
  assert.equal(sanitizeSettings({ ...old, claudeCodeDirs: [] }).windows[0]?.account, null, 'a folder not in the list');
});

test("sanitizeSettings: a window's virtual desktops, all desktops by default; 1.5.0's one desktop becomes a set (Phases 10, 11)", () => {
  const D2 = '80a258a8-9855-44a1-8839-d137d9ec5eb1';
  const D3 = 'acb154a0-6a1d-4080-8a84-65ecf4365749';
  const old = sanitizeSettings({
    claudeCodeDirs: ['E:\\work'],
    windows: [
      { account: null, desktop: { id: '{80A258A8-9855-44A1-8839-D137D9EC5EB1}', number: 2 } },
      { account: 'E:\\work', desktop: 'Desktop 3' },
    ],
  });
  assert.deepEqual(
    old.windows.map((w) => w.desktops),
    [[{ id: D2, number: 2 }], null],
  );
  const sets = sanitizeSettings({
    claudeCodeDirs: ['E:\\work'],
    windows: [
      { account: null, desktops: [{ id: D2, number: 2 }, { id: D3, number: 3 }], desktop: null },
      { account: 'E:\\work', desktops: [] },
    ],
  });
  assert.deepEqual(
    sets.windows.map((w) => w.desktops),
    [[{ id: D2, number: 2 }, { id: D3, number: 3 }], null],
    'desktops wins over an old desktop; an empty list is all desktops',
  );
  const mac = sanitizeSettings({ windows: [{ desktop: { id: null, number: null } }] });
  assert.deepEqual(mac.windows[0]?.desktops, [{ id: null, number: null }], 'macOS / Linux: the desktop it is on');
});

test('sanitizeSettings: background renewal on by default; stops only for accounts that exist (Phase 8)', () => {
  assert.equal(DEFAULT_SETTINGS.autoRenew, true);
  assert.deepEqual(DEFAULT_SETTINGS.renewStopped, []);
  assert.equal(sanitizeSettings({ autoRenew: false }).autoRenew, false);
  assert.equal(sanitizeSettings({ autoRenew: 'no' }).autoRenew, true);
  const s = sanitizeSettings({
    claudeCodeDirs: ['E:\\work'],
    renewStopped: [
      { account: null, claudeVersion: '2.1.283' },
      { account: 'E:\\work', claudeVersion: '2.1.290' },
      { account: 'F:\\removed', claudeVersion: '2.1.283' },
      { account: null, claudeVersion: '2.1.300' },
      { account: 'E:\\work' },
      'junk',
    ],
  });
  // The default account's entries (null, before D104) go: there is no such account any more.
  assert.deepEqual(s.renewStopped, [{ account: 'E:\\work', claudeVersion: '2.1.290' }]);
});

test('sanitizeSettings keeps known source modes only', () => {
  assert.equal(DEFAULT_SETTINGS.source, 'auto');
  assert.equal(sanitizeSettings({ source: 'claude-desktop' }).source, 'claude-desktop');
  assert.equal(sanitizeSettings({ source: 'claude-ai' }).source, 'auto');
  assert.equal(sanitizeSettings({ source: 42 }).source, 'auto');
});

test('sanitizeSettings: Phase 4 options (lock, scale, theme, notifications, shortcuts)', () => {
  assert.equal(DEFAULT_SETTINGS.locked, false);
  assert.equal(DEFAULT_SETTINGS.theme, 'dark');
  assert.deepEqual(DEFAULT_SETTINGS.notifyAt, [75, 90, 100]);
  const s = sanitizeSettings({
    locked: true,
    scale: 1.3,
    theme: 'light',
    notifyAt: [100, 90, 'x', 50, 90],
    notifyReset: false,
    shortcutsEnabled: false,
    toggleShortcut: 'Ctrl+Shift+F9',
    lockShortcut: 'L',
  });
  assert.equal(s.locked, true);
  assert.equal(s.scale, 1.3);
  assert.equal(s.theme, 'light');
  assert.deepEqual(s.notifyAt, [90, 100]);
  assert.equal(s.notifyReset, false);
  assert.equal(s.shortcutsEnabled, false);
  assert.equal(s.toggleShortcut, 'Ctrl+Shift+F9');
  assert.equal(s.lockShortcut, DEFAULT_SETTINGS.lockShortcut); // no modifier: rejected
  const bad = sanitizeSettings({ locked: 'yes', scale: 1.2, theme: 'blue', notifyAt: 'all' });
  assert.equal(bad.locked, false);
  assert.equal(bad.scale, 1);
  assert.equal(bad.theme, 'dark');
  assert.deepEqual(bad.notifyAt, [75, 90, 100]);
  assert.deepEqual(sanitizeSettings({ notifyAt: [] }).notifyAt, []); // all switched off
});

test('stepScale moves one size up or down and stops at the ends', () => {
  assert.equal(stepScale(1, 1), 1.15);
  assert.equal(stepScale(1.15, -1), 1);
  assert.equal(stepScale(1.5, 1), 1.5);
  assert.equal(stepScale(0.9, -1), 0.9);
  assert.equal(stepScale(1.2, 1), 1.15); // unknown value: treated as 100 %
});

test('sanitizeSettings keeps compactHidden as a list of unique ids', () => {
  assert.deepEqual(DEFAULT_SETTINGS.compactHidden, []);
  assert.deepEqual(sanitizeSettings({ compactHidden: 'weekly_all' }).compactHidden, []);
  assert.deepEqual(
    sanitizeSettings({ compactHidden: ['weekly_all', 7, '', 'weekly_scoped:fable', 'weekly_all', 'x'.repeat(101)] }).compactHidden,
    ['weekly_all', 'weekly_scoped:fable'],
  );
});

test('sanitizeSettings keeps Claude Code folders, and a window’s folder only when it is in the list', () => {
  assert.deepEqual(DEFAULT_SETTINGS.claudeCodeDirs, []);
  const dirs = ['D:\\Revaal\\claude-config', 'E:\\work', 'D:\\Revaal\\claude-config', ' ', 42, 'x'.repeat(1025)];
  const clean = sanitizeSettings({ claudeCodeDirs: dirs, windows: [{ account: 'E:\\work' }] });
  assert.deepEqual(clean.claudeCodeDirs, ['D:\\Revaal\\claude-config', 'E:\\work']);
  assert.equal(clean.windows[0]?.account, 'E:\\work');
  assert.equal(sanitizeSettings({ claudeCodeDirs: ['E:\\work'], windows: [{ account: 'F:\\gone' }] }).windows[0]?.account, null);
  assert.equal(sanitizeSettings({ windows: [{ account: 'E:\\work' }] }).windows[0]?.account, null, 'not in the list');
  assert.equal(sanitizeSettings({ claudeCodeDirs: Array.from({ length: 30 }, (_, i) => `D:\\a${i}`) }).claudeCodeDirs.length, 20);
});

test('loadSnapshot treats snapshots cached before Phase 3 as Claude Code data', () => {
  const dir = mkdtempSync(join(tmpdir(), 'claude-usage-cache-'));
  try {
    const file = join(dir, 'last-usage.json');
    const meter = { id: 'session', group: 'session', label: 'Current session', percent: 5, severity: 'normal', resetsAt: null, isActive: false };
    writeFileSync(file, JSON.stringify({ fetchedAt: '2026-09-24T10:00:00.000Z', plan: 'Max 20×', meters: [meter], breakdown: [], spend: null }));
    assert.equal(loadSnapshot(file)?.source, 'claude-code');
    writeFileSync(file, JSON.stringify({ fetchedAt: '2026-09-24T10:00:00.000Z', plan: null, meters: [meter], source: 'claude-desktop' }));
    assert.equal(loadSnapshot(file)?.source, 'claude-desktop');
    assert.equal(loadSnapshot(file)?.account, null, 'cached before accounts were shown');
    const account = { email: 'ada@example.com', name: null, organization: 'Analytical Engines Ltd' };
    writeFileSync(file, JSON.stringify({ fetchedAt: '2026-09-24T10:00:00.000Z', plan: null, meters: [meter], account }));
    assert.deepEqual(loadSnapshot(file)?.account, account);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('parseRetryAfter handles seconds and HTTP dates', () => {
  const now = Date.parse('2026-09-23T12:00:00Z');
  assert.equal(parseRetryAfter('120', now), 120);
  assert.equal(parseRetryAfter('Wed, 23 Sep 2026 12:05:00 GMT', now), 300);
  assert.equal(parseRetryAfter(null, now), null);
  assert.equal(parseRetryAfter('soon', now), null);
});

test('encodePng produces a valid PNG whose pixels round-trip', () => {
  const size = 16;
  const pixels = renderRing(size, { percent: 50, severity: 'warning' });
  const png = encodePng(size, size, pixels);
  assert.deepEqual([...png.subarray(0, 8)], [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

  // Extract IDAT, inflate, strip filter bytes, compare with the input pixels.
  const idatAt = png.indexOf('IDAT');
  const length = png.readUInt32BE(idatAt - 4);
  const raw = inflateSync(png.subarray(idatAt + 4, idatAt + 4 + length));
  const rows = [];
  for (let y = 0; y < size; y++) rows.push(raw.subarray(y * (size * 4 + 1) + 1, (y + 1) * (size * 4 + 1)));
  assert.deepEqual(new Uint8Array(Buffer.concat(rows)), pixels);
});

test('renderRing fills the arc clockwise from 12 o’clock', () => {
  const size = 32;
  const px = renderRing(size, { percent: 25, severity: 'normal' });
  const at = (x: number, y: number) => [...px.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)];
  // Right-hand side of the top-right quadrant is inside the 25% arc → severity color (green).
  const inArc = at(26, 9);
  assert.ok(inArc[1]! > inArc[0]! && inArc[3]! > 200, `expected green arc pixel, got ${inArc}`);
  // Left side of the ring is track → grey.
  const onTrack = at(3, 16);
  assert.ok(onTrack[0] === onTrack[1] && onTrack[3]! > 0, `expected grey track pixel, got ${onTrack}`);
  // Center is transparent.
  assert.equal(at(16, 16)[3], 0);
});

test('the update dot (D56): coral in the menu icon, and in the tray ring’s corner with a gap around it', () => {
  const size = 32;
  const pixel = (px: Uint8Array, x: number, y: number) => [...px.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)];
  const dot = renderDot(size);
  assert.deepEqual(pixel(dot, 16, 16), [...BRAND_RGB, 255], 'centre: coral');
  assert.equal(pixel(dot, 2, 2)[3], 0, 'corner: transparent');

  const plain = renderRing(size, { percent: 100, severity: 'normal' });
  const badged = renderRing(size, { percent: 100, severity: 'normal', badge: true });
  assert.deepEqual(pixel(badged, 25, 7), [...BRAND_RGB, 255], 'the dot sits top-right');
  assert.ok(pixel(plain, 17, 5)[3]! > 200 && pixel(badged, 17, 5)[3]! < 64, 'the ring is cut away around it');
  assert.deepEqual(pixel(badged, 3, 16), pixel(plain, 3, 16), 'the rest of the ring is untouched');
});

test('one tray icon per window (D102): a ChatGPT account’s ring has a periwinkle dot in its middle', () => {
  const size = 32;
  const pixel = (px: Uint8Array, x: number, y: number) => [...px.subarray((y * size + x) * 4, (y * size + x) * 4 + 4)];
  const claude = renderRing(size, { percent: 40, severity: 'normal' });
  const chatgpt = renderRing(size, { percent: 40, severity: 'normal', mark: CODEX_BRAND_RGB });
  assert.equal(pixel(claude, 16, 16)[3], 0, 'a Claude ring is empty inside');
  assert.deepEqual(pixel(chatgpt, 16, 16), [...CODEX_BRAND_RGB, 255], 'the dot in the middle');
  assert.deepEqual(pixel(chatgpt, 3, 16), pixel(claude, 3, 16), 'the ring itself is the same');
});
