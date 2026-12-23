import assert from 'node:assert/strict';
import { test } from 'node:test';
import { defaultGroups, dropIndex, groupPlan, groupsOf, movedKey, orderedKeys, sanitizeGroups } from './group-core';
import { DEFAULT_SETTINGS, sanitizeSettings } from './settings';

const card = { width: 312, height: 300 };
const tall = { width: 312, height: 420 };
const pill = { width: 260, height: 64 };

test('groupPlan stacks windows under the header, a gap apart, inside the padding', () => {
  assert.deepEqual(groupPlan('vertical', [card, tall], 1), {
    width: 312 + 16,
    height: 28 + 300 + 8 + 420 + 8,
    slots: [
      { x: 8, y: 28, ...card },
      { x: 8, y: 336, ...tall },
    ],
  });
});

test('groupPlan puts windows side by side; the frame is as high as the tallest', () => {
  assert.deepEqual(groupPlan('horizontal', [card, tall, pill], 1), {
    width: 8 + 312 + 8 + 312 + 8 + 260 + 8,
    height: 28 + 420 + 8,
    slots: [
      { x: 8, y: 28, ...card },
      { x: 328, y: 28, ...tall },
      { x: 648, y: 28, ...pill },
    ],
  });
});

test('groupPlan scales the frame with the Size setting and keeps a minimum width', () => {
  const big = groupPlan('vertical', [{ width: 468, height: 450 }], 1.5);
  assert.deepEqual(big.slots[0], { x: 12, y: 42, width: 468, height: 450 });
  assert.deepEqual({ width: big.width, height: big.height }, { width: 492, height: 42 + 450 + 12 });
  // One narrow window: the header (mark, name, count, menu button) still fits.
  assert.equal(groupPlan('vertical', [{ width: 90, height: 60 }], 1).width, 150);
  assert.deepEqual(groupPlan('horizontal', [], 1), { width: 150, height: 36, slots: [] });
});

test('dropIndex: the dropped window lands between the others by its centre', () => {
  const plan = groupPlan('vertical', [card, card, card], 1);
  const at = (y: number) => ({ x: 500, y, ...card });
  // The first window dragged below the second one's centre, then below the third's.
  assert.equal(dropIndex('vertical', plan.slots, 0, at(400)), 1);
  assert.equal(dropIndex('vertical', plan.slots, 0, at(700)), 2);
  // Barely moved: it stays where it was.
  assert.equal(dropIndex('vertical', plan.slots, 0, at(60)), 0);
  assert.equal(dropIndex('vertical', plan.slots, 1, at(330)), 1);
  // The last one dragged far above the frame: first, and it never leaves the group.
  assert.equal(dropIndex('vertical', plan.slots, 2, at(-900)), 0);

  const row = groupPlan('horizontal', [card, card], 1);
  assert.equal(dropIndex('horizontal', row.slots, 0, { x: 400, y: -50, ...card }), 1);
  assert.equal(dropIndex('horizontal', row.slots, 1, { x: -100, y: 900, ...card }), 0);
});

test('orderedKeys and movedKey: the saved order first, new windows last', () => {
  assert.deepEqual(orderedKeys(['a', 'b', 'c', 'd'], ['c', 'gone', 'a']), ['c', 'a', 'b', 'd']);
  assert.deepEqual(orderedKeys(['a', 'b'], []), ['a', 'b']);
  assert.deepEqual(movedKey(['a', 'b', 'c'], 0, 2), ['b', 'c', 'a']);
  assert.deepEqual(movedKey(['a', 'b', 'c'], 2, 0), ['c', 'a', 'b']);
  assert.deepEqual(movedKey(['a', 'b', 'c'], 1, 1), ['a', 'b', 'c']);
});

const stacked = { on: true, layout: 'vertical', position: null, order: [] };

test('sanitizeGroups: grouped and stacked unless the file says otherwise', () => {
  // No groups in the file (a version before them), or nothing readable: the default.
  assert.deepEqual(sanitizeGroups(undefined), { claude: stacked, codex: stacked });
  assert.deepEqual(sanitizeGroups({ claude: { layout: 'diagonal' }, codex: 'yes' }), { claude: stacked, codex: stacked });
  // What the unreleased build of 2026-12-22 wrote: null for "not grouped" (its default), a group without `on`.
  assert.deepEqual(sanitizeGroups({ claude: null, codex: { layout: 'horizontal', position: { x: -274, y: 1607 }, order: [] } }), {
    claude: stacked,
    codex: { on: true, layout: 'horizontal', position: { x: -274, y: 1607 }, order: [] },
  });
  // Only `on: false` turns a group off; its layout is kept for the next time.
  assert.deepEqual(sanitizeGroups({ claude: { on: false, layout: 'horizontal' }, codex: { on: 0 } }), {
    claude: { on: false, layout: 'horizontal', position: null, order: [] },
    codex: stacked,
  });
  assert.deepEqual(sanitizeGroups({ claude: { layout: 'horizontal', position: { x: 10.6, y: -4.2 }, order: ['a', 'a', 7, '', 'b'] }, codex: { layout: 'vertical', position: 'top' } }), {
    claude: { on: true, layout: 'horizontal', position: { x: 11, y: -4 }, order: ['a', 'b'] },
    codex: stacked,
  });
});

test('groupsOf: every company packed one way, or placed freely', () => {
  assert.deepEqual(groupsOf('horizontal'), { claude: { ...stacked, layout: 'horizontal' }, codex: { ...stacked, layout: 'horizontal' } });
  assert.deepEqual(groupsOf(null), { claude: { ...stacked, on: false }, codex: { ...stacked, on: false } });
  assert.deepEqual(defaultGroups(), { claude: stacked, codex: stacked });
  assert.notEqual(defaultGroups().claude, defaultGroups().codex);
});

test('settings: grouped by default, and groups survive a round trip', () => {
  assert.deepEqual(DEFAULT_SETTINGS.groups, { claude: stacked, codex: stacked });
  assert.deepEqual(sanitizeSettings({}).groups, { claude: stacked, codex: stacked });
  const groups = {
    claude: { on: true, layout: 'horizontal' as const, position: { x: 40, y: 60 }, order: ['C:\\Users\\me\\.claude-account-1'] },
    codex: { on: false, layout: 'vertical' as const, position: null, order: [] },
  };
  assert.deepEqual(sanitizeSettings({ groups }).groups, groups);
  assert.deepEqual(sanitizeSettings(JSON.parse(JSON.stringify(sanitizeSettings({ groups })))).groups, groups);
});
