import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupsOf } from './group-core';
import { frameBounds, framePlan, framePosition, groupDesktops, reorderGroup, resetOnRemoval, restoreCardOrder, unfoldedSlots } from './group-lifecycle';
import { groupForAccount, moveAccount, removeCustomGroup, resolveGroups } from './group-membership';
import { createMockSource } from './mock';
import { DEFAULT_SETTINGS, SettingsStore, sanitizeSettings } from './settings';
import type { DesktopSet } from './virtual-desktops-core';

const chat = 'codex:/chat';
const here = [{ id: null, number: 1 }];
const there = [{ id: null, number: 2 }];
const both = [...here, ...there];
const card = (account: string | null, desktops: DesktopSet = null, destroyed = false) => ({
  account, view: { desktops }, win: { isDestroyed: () => destroyed },
});
const work = { id: 'one', name: 'Work', order: ['closed', 'a', 'away', chat, 'last'], layout: 'horizontal', position: { x: 30, y: -400 } };
const personal = { id: 'two', name: 'Personal', order: ['b', 'c'], position: { x: 500, y: 38 } };
const settings = sanitizeSettings({
  groupMode: 'custom',
  claudeCodeDirs: ['a', 'b', 'c', 'd', 'closed', 'away', 'last'],
  codexHomes: ['/chat'],
  customGroups: [work, personal, { id: 'empty', name: 'Empty', order: [] }],
  groups: { claude: { position: { x: -350, y: 28 }, order: ['b', 'a'] } },
});
const a = card('a', here);
const x = card(chat, here);
const b = card('b', there);
const c = card('c', there);
const free = card('d');
const none = card(null);
const live = [free, c, x, none, b, a];
const { packed } = framePlan(settings, live);
const first = packed.get('one')!.group;
const second = packed.get('two')!.group;

function stackWindow(id: string, moves: string[], visible = true, destroyed = false) {
  return {
    isDestroyed: () => destroyed,
    isVisible: () => visible,
    getMediaSourceId: () => id,
    moveAbove: (target: string) => moves.push(`${id} above ${target}`),
  };
}

test('a frame raised without focus recovers unchanged cards in native order, once', () => {
  const moves: string[] = [];
  const frame = stackWindow('frame', moves);
  const one = stackWindow('one', moves);
  const two = stackWindow('two', moves);
  const cards = [one, two];
  restoreCardOrder(frame, cards, () => [two, one, frame]);
  assert.deepEqual(moves, []);
  restoreCardOrder(frame, cards, () => [frame, two, one]);
  assert.deepEqual(moves, ['two above frame', 'one above frame']);
  moves.length = 0;
  restoreCardOrder(frame, cards, () => [two, frame, one]);
  restoreCardOrder(frame, cards, () => [two, one, frame]);
  assert.deepEqual(moves, ['one above frame']);
});

test('order checks skip hidden or destroyed windows and never infer a missing native rank', () => {
  const moves: string[] = [];
  const frame = stackWindow('frame', moves);
  const shown = stackWindow('shown', moves);
  const hidden = stackWindow('hidden', moves, false);
  const gone = stackWindow('gone', moves, true, true);
  const unexpected = () => assert.fail('inactive frames do not need a native walk');
  restoreCardOrder(hidden, [shown], unexpected);
  restoreCardOrder(gone, [shown], unexpected);
  restoreCardOrder(frame, [hidden, gone], unexpected);
  restoreCardOrder(frame, [shown], () => []);
  restoreCardOrder(frame, [shown], () => [shown]);
  restoreCardOrder(frame, [shown], () => [frame]);
  assert.deepEqual(moves, []);
  restoreCardOrder(frame, [hidden, shown, gone], (windows) => {
    assert.deepEqual(windows, [frame, shown]);
    return [frame, shown];
  });
  assert.deepEqual(moves, ['shown above frame']);
});

test('ungroup after Expand All while folded releases fitted cards below the moved header', () => {
  assert(second.mode === 'custom');
  const sizes = [{ width: 312, height: 259 }, { width: 312, height: 299 }];
  const header = { x: 16, y: 16, width: 328, height: 40 };
  const area = { x: 0, y: 0, width: 1536, height: 816 };
  const slots = unfoldedSlots({ ...second, collapsed: true }, sizes, 1, header, area, () => true);
  assert.deepEqual(slots, [{ ...sizes[0], x: 24, y: 44 }, { ...sizes[1], x: 24, y: 311 }]);
});

test('leaving a folded grid uses current occupancy and keeps the lower right corner anchored', () => {
  assert(first.mode === 'custom');
  const size = { width: 312, height: 220 };
  const header = { x: -344, y: 760, width: 328, height: 40 };
  const area = { x: -1536, y: 0, width: 1536, height: 816 };
  const slots = unfoldedSlots({ ...first, layout: 'grid', columns: 40, collapsed: true },
    [size, size], 1, header, area, () => true);
  assert.deepEqual(slots, [{ ...size, x: -656, y: 572 }, { ...size, x: -336, y: 572 }]);
});

test('frame and capture order is independent of window order, with exactly one slot per live overlay', () => {
  const plan = framePlan(settings, [...live, card('closed', null, true)]);
  assert.deepEqual([...plan.packed.keys()], ['one', 'two']);
  assert.deepEqual(plan.packed.get('one')?.members, [a, x]);
  assert.deepEqual(plan.packed.get('two')?.members, [b, c]);
  assert.deepEqual(plan.free, [free, none]);
  const all = [...plan.packed.values()].flatMap((f) => f.members).concat(plan.free);
  assert.equal(all.length, live.length);
  assert.deepEqual(new Set(all), new Set(live));
  assert.deepEqual(groupForAccount(resolveGroups(settings, live), chat), first);
  assert.equal(groupForAccount(resolveGroups(settings, live), 'closed'), undefined);
  assert.deepEqual(framePlan(settings, live), plan);
});

test('one live member keeps a Custom frame, the last close removes it and reopening restores its ID and slot', () => {
  const destroyed = card('a', null, true);
  assert.deepEqual(framePlan(settings, [x, destroyed]).packed.get('one')?.members, [x]);
  assert.equal(framePlan(settings, [destroyed]).packed.size, 0);
  assert.deepEqual(framePlan(settings, [x, a]).packed.get('one')?.group, first);
  const forgotten = sanitizeSettings({ ...settings, codexHomes: [] });
  assert.deepEqual(forgotten.customGroups[0]?.order, ['closed', 'a', 'away', 'last']);
  assert.deepEqual(framePlan(forgotten, [a]).packed.get('one')?.members, [a]);
});

test('Custom, Free, Auto and back partition live cards independently and preserve inactive settings', () => {
  const off = { ...settings, groupMode: 'free' as const };
  assert.deepEqual(framePlan(off, live), { packed: new Map(), free: live });
  const auto = { ...settings, groupMode: 'auto' as const };
  const plan = framePlan(auto, live);
  assert.deepEqual(plan.packed.get('auto:claude')?.members, [b, a, free, c]);
  assert.deepEqual(plan.free, [x, none]);
  assert.equal(framePlan(auto, [a, card('b', null, true), x]).packed.size, 0);
  assert.equal(framePlan({ ...auto, groups: groupsOf(null) }, live).packed.size, 0);
  const provider = plan.packed.get('auto:claude')!.group;
  assert.equal(resetOnRemoval(auto, provider), true);
  assert.equal(resetOnRemoval(off, provider), false);
  assert.equal(resetOnRemoval(settings, provider), false);
  assert.equal(resetOnRemoval(settings, first), false);
  assert.deepEqual(framePlan({ ...auto, groupMode: 'custom' }, live).packed, packed);
});

test('position saves merge with the newest name and order, leave other groups alone and cannot resurrect deleted IDs', () => {
  const moved = { ...settings, customGroups: moveAccount(settings, 'b', first.id, 0) };
  const next = { ...moved, customGroups: moved.customGroups.map((g) => ({ ...g, name: 'Renamed' })) };
  const position = { x: -900, y: 14 };
  const saved = { ...next, ...framePosition(next, first, position) };
  assert.deepEqual(saved.customGroups[0], { ...next.customGroups[0], position });
  assert.deepEqual(saved.customGroups.slice(1), next.customGroups.slice(1));
  assert.deepEqual(saved.groups, settings.groups);
  const deleted = { ...saved, customGroups: removeCustomGroup(saved.customGroups, first.id) };
  assert.deepEqual({ ...deleted, ...framePosition(deleted, first, position) }, deleted);
});

test('Auto reorders only its provider and resets only its own position', () => {
  const auto = { ...settings, groupMode: 'auto' as const };
  const group = resolveGroups(auto, live)[0]!;
  const reordered = { ...auto, ...reorderGroup(auto, group, 0, 2) };
  const saved = { ...reordered, ...framePosition(reordered, group, null) };
  assert.deepEqual(saved.groups.claude, { ...settings.groups.claude, order: ['a', 'd', 'b', 'c'], position: null });
  assert.deepEqual(saved.groups.codex, auto.groups.codex);
  assert.deepEqual(saved.customGroups, settings.customGroups);
});

test('visible drops in both directions keep closed assignments before, between and after open slots', () => {
  const forward = { ...settings, ...reorderGroup(settings, first, 0, 1) };
  assert.deepEqual(forward.customGroups[0]?.order, ['closed', 'away', chat, 'a', 'last']);
  assert.deepEqual(framePlan(forward, live).packed.get('one')?.members, [x, a]);
  const backward = { ...settings, ...reorderGroup(settings, first, 1, 0) };
  assert.deepEqual(backward.customGroups[0]?.order, ['closed', chat, 'a', 'away', 'last']);
  assert.deepEqual(framePlan(backward, [...live, card('away')]).packed.get('one')?.group.members, [chat, 'a', 'away']);
  assert.deepEqual(backward.customGroups.slice(1), settings.customGroups.slice(1));
  assert.deepEqual(reorderGroup(backward, first, 1, 1), {});
  assert.deepEqual(reorderGroup({ ...settings, groupMode: 'free' }, first, 1, 0), {});
});

test('the first open member establishes a set, including all desktops and the macOS / X11 choice', () => {
  for (const set of [here, null, [{ id: null, number: null }]]) {
    const source = card('a', set);
    assert.deepEqual(groupDesktops([source, b]), { source, set, changes: [b] });
    assert.deepEqual(groupDesktops([source]), { source, set, changes: [] });
  }
});

test('a transfer to index zero inherits the destination even when its old first member closed', () => {
  const next = { ...settings, customGroups: moveAccount(settings, 'a', 'two', 0) };
  const plan = framePlan(next, [a, x, c]);
  const joined = plan.packed.get('two')!;
  assert.deepEqual(joined.members, [a, c]);
  assert.deepEqual(groupDesktops(joined.members, second), { source: c, set: there, changes: [a] });
  assert.deepEqual(groupDesktops(plan.packed.get('one')!.members, first), { source: x, set: here, changes: [] });
});

test('reordering and detaching do not change desktop sets or affect another group or a free card', () => {
  assert.deepEqual(groupDesktops([x, a], first), { source: a, set: here, changes: [] });
  assert.deepEqual(groupDesktops([c, b], second), { source: b, set: there, changes: [] });
  const next = { ...settings, customGroups: moveAccount(settings, 'a', null) };
  const plan = framePlan(next, live);
  assert.deepEqual(plan.free.map((w) => w.view.desktops), [null, null, here]);
  assert.deepEqual(groupDesktops(plan.packed.get('one')!.members, first).changes, []);
  assert.deepEqual(groupDesktops(plan.packed.get('two')!.members, second).set, there);
});

test('a joining multi-desktop window also inherits the destination’s last desktop only on entry', () => {
  const incumbent = card('c', both);
  const joining = card('a', both);
  assert.deepEqual(groupDesktops([joining, incumbent], second).changes, [joining]);
  assert.deepEqual(groupDesktops([joining, incumbent], { ...second, members: ['a', 'c'] }).changes, []);
});

test('custom-groups mock has stable unique keys, ordered frames and an independent free card', () => {
  const mock = createMockSource('custom-groups');
  const keys = [mock.folder!.dir, ...mock.extraWindows.map((w) => w.folder.dir)];
  assert.equal(new Set(keys).size, 5);
  assert.deepEqual(mock.customGroups?.map((g) => [g.id, g.layout, g.order]), [
    ['work', 'horizontal', keys.slice(0, 2)], ['personal', 'vertical', keys.slice(2, 4)],
  ]);
  assert.equal(mock.free?.account, keys[4]);
  assert.deepEqual(createMockSource('custom-groups').customGroups, mock.customGroups);
  assert.equal(createMockSource('several-accounts').customGroups, undefined);
});

test('a folded header accepts an unchanged native minimum height without repeated placement', () => {
  const area = { x: 0, y: 0, width: 1920, height: 1020 };
  const wanted = { x: 372, y: 16, width: 328, height: 40 };
  const actual = { ...wanted, height: 47 };
  const placement = { wanted, actual, headerOnly: true };
  assert.equal(frameBounds(actual, wanted, wanted, area, true, undefined, placement), actual);
  for (const change of [{ x: 373 }, { height: 48 }, { width: 333 }]) {
    const changed = { ...actual, ...change };
    assert.notEqual(frameBounds(changed, wanted, wanted, area, true, undefined, placement), changed);
  }
  assert.notEqual(frameBounds(actual, wanted, wanted, area, true, undefined, { wanted, actual }), actual);
  const expanded = { width: 328, height: 400 };
  assert.equal(frameBounds(actual, wanted, expanded, area, true, undefined, placement).height, 400);
});

test('a native move with two DIPs of rounding corrects size at the new origin before folding', () => {
  const area = { x: 0, y: 0, width: 1536, height: 816 };
  const plan = { width: 896, height: 178 };
  const moved = { x: 616, y: 618, width: 898, height: 180 };
  assert.deepEqual(frameBounds(moved, plan, plan, area, true), { ...moved, ...plan });
  const folded = { width: 328, height: 40 };
  const header = frameBounds(moved, plan, folded, area, true);
  assert.deepEqual(frameBounds(header, folded, plan, area, true), { ...moved, ...plan });
});

test('right and bottom anchored frames do not drift over repeated fractional-DPI refits', () => {
  const area = { x: 0, y: 0, width: 1536, height: 816 };
  const expanded = { width: 328, height: 320 };
  const compact = { width: 399, height: 179 };
  let previous = expanded;
  let actual = { ...expanded, x: 848, y: 480 };
  for (let cycle = 0; cycle < 10; cycle++) {
    for (const wanted of [{ ...compact, height: 280 }, compact, { ...compact, height: 280 }, expanded]) {
      const next = frameBounds(actual, previous, wanted, area, true);
      assert.equal(next.x + wanted.width, 1176);
      assert.equal(next.y + wanted.height, 800);
      actual = { ...next, width: wanted.width + 1, height: wanted.height + 1 };
      previous = wanted;
      assert.equal(frameBounds(actual, previous, wanted, area, true), actual);
    }
  }
  assert.deepEqual(frameBounds(actual, previous, compact, area, false), { x: 848, y: 480, ...compact });
});

test('the custom fixture can run in a fresh store without sharing configuration across launches', () => {
  const mock = new SettingsStore(null);
  mock.update({ ...settings, opacity: 0.6, theme: 'light', windows: live.map((o) => ({ ...o.view, account: o.account, position: null, compact: true })) });
  mock.flush();
  assert.equal(resolveGroups(mock.get()).length, 2);
  assert.deepEqual(new SettingsStore(null).get(), DEFAULT_SETTINGS);
});

test('reopening the first saved member inherits all desktops from the remaining member', () => {
  const remaining = card(chat, null);
  const previous = framePlan(settings, [remaining]).packed.get(first.id)!.group;
  const reopened = framePlan(settings, [remaining, a]).packed.get(first.id)!;
  assert.deepEqual(reopened.members, [a, remaining]);
  assert.deepEqual(groupDesktops(reopened.members, previous), { source: remaining, set: null, changes: [a] });
});
