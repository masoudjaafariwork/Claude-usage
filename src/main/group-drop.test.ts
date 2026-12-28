import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { CustomGroupLayout } from '../shared/types';
import { groupPlan, insertionIndex } from './group-core';
import { destination, dropPatch, type DropFrame } from './group-drop';
import { frameBounds, framePlan } from './group-lifecycle';
import { resolveGroups, type ResolvedGroup } from './group-membership';
import { createMockSource } from './mock';
import { sanitizeSettings } from './settings';

const layouts: CustomGroupLayout[] = ['vertical', 'horizontal', 'grid'];
const key = 'codex:/chat';
const at = (x: number, y: number, width = 32, height = 60) => ({ x: x - width / 2, y: y - height / 2, width, height });
const sizes = [{ width: 80, height: 40 }, { width: 200, height: 120 }, { width: 160, height: 80 }];
function fixture(source: CustomGroupLayout = 'vertical', target: CustomGroupLayout = 'grid') {
  const group = { name: 'Team', position: { x: -350, y: 80 }, columns: 2, layout: target };
  return sanitizeSettings({
    groupMode: 'custom', claudeCodeDirs: ['a', 'b', 'c', 'd', 'front', 'middle', 'end', 'away'], codexHomes: ['/chat'],
    windows: [key, 'a', 'b', 'c', 'd'].map((account) => ({ account, compact: account === key })),
    customGroups: [
      { ...group, layout: source, id: 'one', order: [key, 'away'], columns: 8 },
      { ...group, id: 'two', order: ['front', 'a', 'middle', 'b', 'c', 'end'] },
      { ...group, id: 'three', order: ['d'] },
    ],
  });
}
function frame(group: ResolvedGroup, x = -350, y = 80): DropFrame {
  const { slots, width, height } = groupPlan(group.layout, sizes.slice(0, group.members.length), 1);
  return { group, bounds: { x, y, width, height }, slots, eligible: true, activation: 0 };
}
const [source, target] = resolveGroups(fixture());
const a = frame(source!), b = frame(target!);

test('half-open frames include headers, padding, gaps and fractional centres on negative monitors', () => {
  const { x, y, width, height } = b.bounds;
  const right = frame(source!, x + width);
  const hits = [b, right];
  for (const [dx, dy] of [[0, 0], [1, 15], [2, 45], [172, 152], [width - 0.5, height - 0.5]] as const) {
    for (const size of [1, 40, 311, 800]) assert.equal(destination(hits, at(x + dx, y + dy, size, 45)), b);
  }
  assert.equal(destination(hits, at(x + width, y)), right);
  assert.equal(destination(hits, at(x, y + height)), undefined);
  assert.equal(destination(hits, at(x - 0.5, y)), undefined);
  assert.equal(destination(hits, at(x, y - 0.5)), undefined);
  assert.equal(destination([], at(x, y)), undefined);
});

test('overlap includes the source, prefers native order then activation, breaks exact ties by definition', () => {
  const card = at(-310, 110);
  const last = { ...b, activation: 1 };
  for (let i = 0; i < 10; i++) {
    assert.equal(destination([a, b], card), a);
    assert.equal(destination([a, last], card), last);
    assert.equal(destination([last, a], card, () => a), a);
    assert.equal(destination([last, a], card, () => undefined), last);
    assert.equal(destination([{ ...last, eligible: false }, a], card), a);
  }
  assert.equal(destination([{ ...a, group: { ...a.group, members: [] } }], card), undefined);
});

test('invalid coordinates, dimensions, slots and stale sources cannot change membership', () => {
  const state = fixture();
  for (const bad of [{ x: NaN }, { y: Infinity }, { width: 0 }, { height: -1 }, { width: Infinity }]) {
    const card = { ...at(-310, 110), ...bad };
    assert.equal(destination([a], card), undefined);
    assert.equal(destination([{ ...a, bounds: { ...a.bounds, ...bad } }], at(-310, 110)), undefined);
    assert.equal(dropPatch(state, key, 'one', undefined, card), undefined);
  }
  for (const invalid of [{ ...b, eligible: false }, { ...b, slots: [] }, { ...b, slots: [...b.slots, at(1, 2)] }]) {
    assert.equal(dropPatch(state, key, 'one', invalid, at(-310, 110)), undefined);
  }
  assert.equal(dropPatch(state, key, null, b, at(-310, 110)), undefined);
  assert.equal(dropPatch({ ...state, locked: true }, key, 'one', b, at(-310, 110)), undefined);
});

test('linear insertion compares centres in the packing direction, including exact ties', () => {
  for (const layout of ['vertical', 'horizontal'] as const) {
    const { slots } = groupPlan(layout, sizes, 1);
    const vertical = layout === 'vertical';
    const index = (n: number) => insertionIndex(layout, slots, vertical ? at(200, n) : at(n, 200));
    assert.equal(index(0), 0);
    slots.forEach((slot, i) => {
      const centre = vertical ? slot.y + slot.height / 2 : slot.x + slot.width / 2;
      assert.equal(index(centre), i);
      assert.equal(index(centre + 0.5), i + 1);
      assert.equal(index((vertical ? slot.y + slot.height : slot.x + slot.width) + 4), i + 1);
    });
  }
});

test('grid insertion splits full tracks, including slack, gap intersections and the empty tail', () => {
  const insert = (x: number, y: number) => insertionIndex('grid', b.slots, at(x, y));
  // Column edges 8..168 and 176..376. Row edges 28..148 and 156..236.
  assert.equal(insert(8, 0), 0);
  assert.equal(insert(88, 50), 0);
  assert.equal(insert(88.5, 50), 1);
  assert.equal(insert(172, 152), 1);
  assert.equal(insert(173, 152), 1);
  assert.equal(insert(172, 153), 3);
  assert.equal(insert(173, 153), 3);
  assert.equal(insert(276, 152), 1);
  assert.equal(insert(276.5, 152), 2);
  assert.equal(insert(10, 152.5), 2);
  assert.equal(insert(375, 240), 3);
});

test('every one of N + 1 incoming boundaries is reachable with mixed cards and sparse or full rows', () => {
  for (const layout of layouts) for (const columns of [1, 2, 3, 5, 40]) for (let n = 1; n <= 12; n++) {
    const cards = Array.from({ length: n }, (_, i) => sizes[i % sizes.length]!);
    const { slots } = groupPlan(layout, cards, 1, columns);
    const seen = new Set<number>();
    for (const { x, y } of slots) {
      const right = Math.max(...slots.filter((s) => s.x === x).map((s) => s.width));
      const bottom = Math.max(...slots.filter((s) => s.y === y).map((s) => s.height));
      for (const r of [at(x, y, 312, 262), at(x + right, y + bottom, 81, 41)]) {
        seen.add(insertionIndex(layout, slots, r));
      }
    }
    assert.deepEqual([...seen], Array.from({ length: n + 1 }, (_, i) => i));
  }
});

for (const from of layouts) for (const to of layouts) {
  test(`one atomic ${from} → ${to} transfer preserves closed assignments, other frames and preferences`, () => {
    const state = fixture(from, to);
    const dest = frame(resolveGroups(state)[1]!);
    const original = structuredClone(state);
    const expected = ['front', 'a', 'middle', 'b', 'c', 'end'];
    for (const [i, saved] of [1, 3, 4, 6].entries()) {
      const slot = dest.slots[Math.min(i, 2)]!;
      const end = i === 3;
      const card = at(slot.x - 350 + (end ? slot.width : 0), slot.y + 80 + (end ? slot.height : 0));
      const patch = dropPatch(state, key, 'one', dest, card)!;
      const result = sanitizeSettings({ ...state, ...patch });
      assert.deepEqual(state, original);
      assert.deepEqual(result.customGroups, [
        { ...state.customGroups[0], order: ['away'] },
        { ...state.customGroups[1], order: expected.toSpliced(saved, 0, key) }, state.customGroups[2],
      ]);
      assert.deepEqual(result.windows, state.windows);
      assert.equal(resolveGroups(result)[0]?.members[i], key);
      const reopened = resolveGroups(result, result.customGroups.flatMap((g) => g.order.map((account) => ({ account }))));
      assert.deepEqual(reopened.map((g) => g.members), result.customGroups.map((g) => g.order));
    }
  });
}

for (const layout of layouts) {
  test(`repeated detach and free → ${layout} preserve the last visible member, negative positions and empty definitions`, () => {
    const state = fixture(layout);
    state.customGroups[0]!.order = [key, 'a'];
    state.customGroups[1]!.order = ['b', 'c'];
    for (let i = 0; i < 12; i++) {
      const card = at(-1200, -450, 312, 240);
      Object.assign(state, dropPatch(state, key, 'one', undefined, card));
      assert.deepEqual(state.windows[0]?.position, { x: card.x, y: card.y });
      assert.equal(dropPatch(state, key, null, undefined, card), undefined);
      const f = frame(resolveGroups(state)[0]!);
      Object.assign(state, dropPatch(state, key, null, f, at(-340, 90)));
      assert.deepEqual(state.customGroups[0]!.order, [key, 'a']);
      const packed = framePlan(state, state.windows.map((w) => ({ ...w, win: { isDestroyed: () => false } })));
      assert.equal(packed.free.length, 0);
      assert.equal([...packed.packed.values()].flatMap((f) => f.members).length, state.windows.length);
    }
    Object.assign(state, dropPatch(state, 'a', 'one', undefined, at(40, 60)));
    Object.assign(state, dropPatch(state, key, 'one', undefined, at(40, 60)));
    assert.deepEqual(state.customGroups[0]!.order, []);
    assert.equal(resolveGroups(state).some((g) => g.id === 'one'), false);
  });
}

test('same-slot is a no-op, Custom reorders, Free ignores groups and Auto snaps back within its provider', () => {
  const state = fixture();
  assert.equal(dropPatch(state, 'a', 'two', b, at(-330, 132)), undefined);
  assert.deepEqual(dropPatch(state, 'c', 'two', b, at(-330, 132))?.customGroups?.[1]?.order,
    ['front', 'c', 'a', 'middle', 'b', 'end']);
  state.groupMode = 'free';
  assert.equal(dropPatch(state, key, 'one', b, at(-330, 132)), undefined);
  state.groupMode = 'auto';
  const group = resolveGroups(state)[0]!;
  const auto = { ...frame(group), slots: groupPlan('vertical', [...sizes, sizes[0]!], 1).slots };
  const patch = dropPatch(state, 'a', group.id, auto, at(4000, 4000));
  assert.deepEqual(patch?.groups?.claude.order, ['b', 'c', 'd', 'a']);
  assert.equal(patch?.customGroups, undefined);
  assert.equal(destination([auto], at(-330, 132)), undefined);
});

test('each drag fixture shows five distinct accounts, retaining the same frame origins', () => {
  for (const scenario of ['custom-drag', 'custom-drag-transfer', 'custom-drag-joined', 'custom-drag-detached'] as const) {
    const mock = createMockSource(scenario, 1);
    const groups = mock.customGroups!;
    const keys = groups.flatMap((g) => g.order);
    if (keys.length === 4) keys.push(mock.free!.account);
    assert.equal(keys.length, 5);
    assert.equal(new Set(keys).size, 5);
    assert.deepEqual(groups.map((g) => [g.id, g.layout, g.position?.x]), [['work', 'grid', 16], ['personal', 'vertical', 720]]);
  }
});

test('transfers and Size changes that temporarily clamp a frame do not switch its anchored edge', () => {
  const area = { x: 0, y: 0, width: 1920, height: 1020 };
  const initial = { x: 16, y: 16, width: 648, height: 678 };
  const large = { width: 972, height: 1012 };
  const clamped = frameBounds(initial, initial, large, area, true);
  assert.equal(clamped.y, 8);
  assert.deepEqual(frameBounds(clamped, large, initial, area, true, undefined, undefined, initial), initial);
  const moved = { ...clamped, y: 6 };
  assert.equal(frameBounds(moved, large, initial, area, true).y, 340);
});

test('provisional sizes during reopen cannot shift a settled bottom anchor across cycles', () => {
  const area = { x: 0, y: 0, width: 1280, height: 680 };
  const initial = { x: 16, y: 5, width: 648, height: 675 };
  let current = initial;
  for (let cycle = 0; cycle < 5; cycle++) {
    for (const height of [411, 666, 675]) {
      const previous = current;
      current = frameBounds({ ...current, height: current.height + 1 }, previous, { width: 648, height },
        area, true, undefined, undefined, initial);
    }
    assert.deepEqual(current, initial);
  }
});

test('a free card can join before, between and after visible members without consuming closed slots', () => {
  for (const layout of layouts) {
    const state = fixture('grid', layout);
    state.customGroups[0]!.order = ['away'];
    const target = frame(resolveGroups(state)[0]!);
    for (const [i, index] of [1, 3, 4, 6].entries()) {
      const slot = target.slots[Math.min(i, 2)]!;
      const end = i === 3;
      const card = at(slot.x - 350 + (end ? slot.width : 0), slot.y + 80 + (end ? slot.height : 0));
      const patch = dropPatch(state, key, null, target, card)!;
      assert.deepEqual(patch.customGroups?.[1]?.order, state.customGroups[1]!.order.toSpliced(index, 0, key));
      assert.equal(patch.windows, undefined);
    }
  }
});

test('a removed destination, a forgotten account and a window without an account cannot claim a slot', () => {
  const state = fixture();
  const card = at(-310, 120);
  assert.equal(dropPatch(state, '', null, b, card), undefined);
  assert.equal(dropPatch({ ...state, codexHomes: [] }, key, 'one', b, card), undefined);
  assert.equal(dropPatch({ ...state, customGroups: [state.customGroups[0]!] }, key, 'one', b, card), undefined);
});
