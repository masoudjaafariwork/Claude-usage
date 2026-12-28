import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { MAX_FOLDERS } from './claude-accounts';
import { MAX_CODEX_HOMES } from './codex-accounts';
import { DEFAULT_GRID_COLUMNS, MAX_GRID_COLUMNS, dropIndex, groupPlan, movedKey } from './group-core';
import { frameBounds, framePosition, groupDesktops, reorderGroup } from './group-lifecycle';
import { columnChoices, groupPatch, validAction, type GroupAction } from './group-management';
import { createCustomGroup, moveAccount, renameCustomGroup, resolveGroups } from './group-membership';
import { DEFAULT_PRESENTATION } from './group-presentation';
import { createMockSource } from './mock';
import { SCALE_OPTIONS, SettingsStore, sanitizeSettings } from './settings';
import { freeSpot } from './window-core';

const keys = ['a', 'codex:/chat', 'b', 'c', 'd'];
const order = ['a', 'closed', 'codex:/chat', 'away', 'b', 'c', 'd'];
const grid = { ...DEFAULT_PRESENTATION, id: 'one', name: 'Team', position: { x: -850, y: 70 }, order, layout: 'grid', columns: 3 };
const other = { ...grid, id: 'two', name: 'Other', order: [], columns: 7 };
const fixture = () => sanitizeSettings({
  groupMode: 'custom', claudeCodeDirs: ['a', 'b', 'c', 'd', 'closed', 'away'], codexHomes: ['/chat'],
  windows: keys.map((account) => ({ account })), customGroups: [grid, other],
});
const change = (columns: number, previous = 3) => ({ kind: 'columns', id: 'one', previous, columns } as const);

test('pre-grid definitions retain positions and assignments, Auto rejects Grid and ignores columns', () => {
  const legacy = { id: grid.id, name: grid.name, position: grid.position, order, layout: 'horizontal' };
  const state = sanitizeSettings({
    ...fixture(), customGroups: [legacy, other], groups: { claude: grid, codex: { on: false, layout: 'horizontal' } },
  });
  assert.deepEqual(state.customGroups, [{ ...DEFAULT_PRESENTATION, ...legacy, columns: 2 }, other]);
  assert.deepEqual(state.groups.claude, { on: true, position: grid.position, order, layout: 'vertical' });
  assert.deepEqual(state.groups.codex, { on: false, position: null, order: [], layout: 'horizontal' });
  assert.equal(createCustomGroup([], 'new', 'New')[0]!.columns, 2);
});

test('invalid saved columns default to two and invalid requests never write a preference', () => {
  assert.equal(DEFAULT_GRID_COLUMNS, 2);
  assert.equal(MAX_GRID_COLUMNS, MAX_FOLDERS + MAX_CODEX_HOMES);
  for (const columns of [undefined, null, false, {}, '3', 0, -4, 3.5, NaN, Infinity, -Infinity, MAX_GRID_COLUMNS + 1, 1e30]) {
    const state = sanitizeSettings({ ...fixture(), customGroups: [{ ...grid, columns }, other] });
    assert.deepEqual(state.customGroups, [{ ...grid, columns: 2 }, other]);
    assert.equal(groupPatch(fixture(), change(columns as number)), null);
    assert.deepEqual(groupPlan('grid', cards, 1, columns as number), groupPlan('grid', cards, 1, 2));
  }
});

test('every supported preference is available once, with a single active range independent of occupancy', () => {
  for (let columns = 1; columns <= MAX_GRID_COLUMNS; columns++) {
    const choices = columnChoices(columns);
    assert.deepEqual(choices.flatMap((r) => r.values), Array.from({ length: MAX_GRID_COLUMNS }, (_, i) => i + 1));
    assert.equal(choices.filter((r) => r.active).length, 1);
    assert.ok(choices.find((r) => r.active)!.values.includes(columns));
    assert.equal(sanitizeSettings({ customGroups: [{ ...grid, columns }] }).customGroups[0]!.columns, columns);
  }
});

test('grid menu saves merge concurrent rename, membership and position edits and reject obsolete choices', () => {
  const state = fixture();
  const original = resolveGroups(state)[0]!;
  state.customGroups = renameCustomGroup(moveAccount(state, 'a', 'two'), 'one', 'Renamed');
  const patch = groupPatch(state, change(4))!;
  assert.deepEqual(patch.customGroups, [{ ...state.customGroups[0], columns: 4 }, state.customGroups[1]]);
  const next = { ...state, ...patch };
  const position = { x: 1, y: -2 };
  assert.deepEqual(framePosition(next, original, position).customGroups, [{ ...next.customGroups[0], position }, next.customGroups[1]]);
  const stack = { kind: 'layout', previous: 'grid', id: 'one', layout: 'vertical' } as const;
  assert.equal(validAction(state, { ...stack, layout: 'diagonal' } as unknown as GroupAction), false);
  assert.equal(groupPatch(next, change(6)), null);
  const stacked = { ...next, ...groupPatch(next, stack) };
  assert.equal(groupPatch(stacked, change(6, 4)), null);
  assert.equal(groupPatch(stacked, { ...stack, layout: 'horizontal' }), null);
  for (const action of [stack, change(6)]) {
    assert.equal(groupPatch({ ...state, groupMode: 'auto' }, action), null);
    assert.equal(groupPatch({ ...state, customGroups: [] }, action), null);
  }
});

test('restart keeps independent counts across empty, closed, mode and layout transitions', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'grid-settings-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'settings.json');
  writeFileSync(path, JSON.stringify(fixture()));
  const store = new SettingsStore(path);
  store.update(groupPatch(store.get(), change(40))!);
  store.update(groupPatch(store.get(), { ...change(1, 7), id: 'two' })!);
  for (const layout of ['vertical', 'horizontal', 'grid'] as const) {
    const previous = store.get().customGroups[0]!.layout;
    store.update(groupPatch(store.get(), { kind: 'layout', layout, previous, id: grid.id })!);
    assert.equal(store.get().customGroups[0]!.layout, layout);
  }
  for (const groupMode of ['free', 'auto', 'custom'] as const) store.update({ groupMode });
  for (const count of [2, 0, 5]) {
    store.update({ windows: fixture().windows.slice(0, count) });
    assert.deepEqual(resolveGroups(store.get()).flatMap((g) => g.members), keys.slice(0, count));
    assert.deepEqual(store.get().customGroups, [{ ...grid, columns: 40 }, { ...other, columns: 1 }]);
  }
  store.flush();
  const saved = readFileSync(path, 'utf8');
  const restarted = new SettingsStore(path);
  assert.deepEqual(restarted.get(), store.get());
  restarted.flush();
  assert.equal(readFileSync(path, 'utf8'), saved);
});

const cards = [
  { width: 140, height: 40 }, { width: 312, height: 300 }, { width: 260, height: 80 },
  { width: 170, height: 50 }, { width: 220, height: 120 },
];

test('two columns use independent maxima and keep every fitted card at the top left', () => {
  assert.deepEqual(groupPlan('grid', cards, 1), {
    width: 596, height: 552,
    slots: [
      { x: 8, y: 28, ...cards[0] }, { x: 276, y: 28, ...cards[1] },
      { x: 8, y: 336, ...cards[2] }, { x: 276, y: 336, ...cards[3] },
      { x: 8, y: 424, ...cards[4] },
    ],
  });
});

test('three columns align the partial last row using maxima from both rows', () => {
  assert.deepEqual(groupPlan('grid', cards, 1, 3), {
    width: 774, height: 464,
    slots: [
      { x: 8, y: 28, ...cards[0] }, { x: 186, y: 28, ...cards[1] }, { x: 506, y: 28, ...cards[2] },
      { x: 8, y: 336, ...cards[3] }, { x: 186, y: 336, ...cards[4] },
    ],
  });
});

test('no phantom rows or columns and no change to linear geometry at either extreme', () => {
  assert.deepEqual(groupPlan('grid', [], 1), { width: 150, height: 36, slots: [] });
  assert.equal(groupPlan('grid', [{ width: 90, height: 60 }], 1, 40).width, 150);
  for (const scale of SCALE_OPTIONS) {
    for (const sizes of [cards.slice(0, 1), cards.slice(0, 4), cards]) {
      assert.deepEqual(groupPlan('grid', sizes, scale, 1), groupPlan('vertical', sizes, scale));
      for (const n of [sizes.length, 40]) assert.deepEqual(groupPlan('grid', sizes, scale, n), groupPlan('horizontal', sizes, scale));
    }
  }
});

test('mixed sizes at every zoom fit once, without overlap, from one account to the supported limit', () => {
  for (const scale of SCALE_OPTIONS) {
    const gap = Math.round(8 * scale);
    for (let count = 1; count <= MAX_GRID_COLUMNS; count++) {
      const sizes = Array.from({ length: count }, (_, i) => ({
        width: Math.ceil((150 + i * 31 % 190) * scale), height: Math.ceil((54 + i * 83 % 440) * scale),
      }));
      for (const columns of [1, 2, 3, 4, 7, 17, 40]) {
        const plan = groupPlan('grid', sizes, scale, columns);
        assert.deepEqual(groupPlan('grid', sizes, scale, columns), plan);
        assert.equal(plan.slots.length, sizes.length);
        plan.slots.forEach(({ x, y, width, height }, i) => {
          assert.deepEqual({ width, height }, sizes[i]);
          assert.ok(x >= gap && y >= Math.round(28 * scale));
          assert.ok(x + width <= plan.width - gap && y + height <= plan.height - gap);
          for (const other of plan.slots.slice(i + 1)) {
            assert.ok(x + width + gap <= other.x || y + height + gap <= other.y);
          }
        });
      }
    }
  }
});

test('drop centres select whole cells, gap midpoints favour left and up, outside drops clamp by axis', () => {
  const slots = groupPlan('grid', cards, 1).slots.map((s) => ({ ...s, x: s.x - 800, y: s.y - 400 }));
  const at = (x: number, y: number) => dropIndex('grid', slots, 1, { x: x - 850, y: y - 425, width: 100, height: 50 });
  for (const [x, y, target] of [
    [250, 300, 0], [272, 100, 0], [272.5, 100, 1], [400, 332, 1], [400, 332.5, 3],
    [272, 332, 0], [273, 333, 3], [272, 333, 2], [273, 332, 1], [400, 420, 3],
    [400, 421, 4], [500, 530, 4], [0, 0, 0], [595, 0, 1], [595, 550, 4],
    [-2000, -2000, 0], [-60, 365, 2], [2000, 365, 3], [2000, 2000, 4],
  ] as const) assert.equal(at(x, y), target, `${x},${y}`);
  assert.equal(dropIndex('grid', [], 0, slots[0]!), 0);
});

test('all horizontal, vertical and diagonal moves use the original slots, including insertion at zero', () => {
  for (const columns of [1, 2, 3, 5, 40]) {
    const { slots } = groupPlan('grid', cards, 1, columns);
    slots.forEach((start, from) => slots.forEach((end, to) => {
      const dropped = { ...start, x: end.x + (end.width - start.width) / 2, y: end.y + (end.height - start.height) / 2 };
      const target = dropIndex('grid', slots, from, dropped);
      assert.equal(target, to);
      const state = fixture();
      const next = { ...state, ...reorderGroup(state, resolveGroups(state)[0]!, from, target) };
      assert.deepEqual(resolveGroups(next)[0]!.members, movedKey(keys, from, to));
      assert.deepEqual(next.customGroups[0]!.order.filter((k) => !keys.includes(k)), ['closed', 'away']);
      assert.deepEqual(next.customGroups[1], other);
    }));
  }
});

test('repeated grid reorders and reopening retain closed assignments and destination desktops', () => {
  const state = fixture();
  for (let i = 0; i < 20; i++) {
    for (const [from, to] of [[4, 0], [0, 4]] as const) {
      Object.assign(state, reorderGroup(state, resolveGroups(state)[0]!, from, to));
    }
    assert.deepEqual(state.customGroups[0], grid);
  }
  const previous = resolveGroups(state)[0]!;
  state.customGroups = moveAccount(state, 'b', 'two', 0);
  const source = { account: 'b', view: { desktops: [{ number: 2, id: null }] } };
  const joining = { account: 'a', view: { desktops: null } };
  const recipient = resolveGroups(state)[1]!;
  state.customGroups = moveAccount(state, 'a', 'two', 0);
  assert.deepEqual(groupDesktops([joining, source], recipient), { source, set: source.view.desktops, changes: [joining] });
  assert.equal(groupDesktops([source, joining], previous).source, joining);
  assert.deepEqual(resolveGroups(state, order.map((account) => ({ account })))[0]!.members, ['closed', keys[1], 'away', 'c', 'd']);
  const forgotten = sanitizeSettings({ ...state, claudeCodeDirs: state.claudeCodeDirs.filter((k) => k !== 'away') });
  assert.deepEqual(forgotten.customGroups[0]!.order, ['closed', keys[1], 'c', 'd']);
  assert.deepEqual(forgotten.customGroups[1], { ...other, order: ['a', 'b'] });
});

test('grid refits keep both trailing edges on a negative monitor across DPI and Size cycles', () => {
  const area = { x: -4000, y: -3000, width: 4000, height: 3000 };
  for (const dpi of [1, 1.25, 1.5]) {
    let previous = groupPlan('grid', cards, 1);
    let actual = { x: -16 - previous.width, y: -16 - previous.height, width: previous.width, height: previous.height };
    for (let cycle = 0; cycle < 10; cycle++) {
      for (const scale of SCALE_OPTIONS) {
        const sizes = cards.map((s) => ({ width: Math.ceil(s.width * scale), height: Math.ceil(s.height * scale) }));
        for (const wanted of [groupPlan('grid', sizes, scale, 3), groupPlan('vertical', sizes, scale),
          groupPlan('horizontal', sizes, scale), groupPlan('grid', sizes.slice(1), scale), groupPlan('grid', cards, 1)]) {
          const next = frameBounds(actual, previous, wanted, area, true);
          assert.equal(next.x + wanted.width, -16);
          assert.equal(next.y + wanted.height, -16);
          const round = (n: number) => Math.ceil(Math.ceil(n * dpi) / dpi);
          actual = { x: next.x, y: next.y, width: round(wanted.width), height: round(wanted.height) };
          previous = wanted;
        }
      }
    }
  }
});

test('reset and shrink keep the header accessible when a grid exceeds both screen dimensions', () => {
  const area = { x: -640, y: 40, width: 640, height: 400 };
  const big = groupPlan('grid', Array(20).fill(cards[1]), 1, 5);
  const small = groupPlan('grid', [cards[0]!], 1);
  const spot = freeSpot(area, big, [area]);
  assert.deepEqual(spot, { x: area.x, y: area.y + 16 });
  const next = frameBounds({ ...spot, width: big.width, height: big.height }, big, small, area, true);
  assert.deepEqual(next, { ...spot, width: small.width, height: small.height });
  assert.equal(frameBounds(next, small, small, area, true), next);
});

test('a left-straddling five-column frame recovers on shrink only when the header would disappear', () => {
  const area = { x: 0, y: 0, width: 1536, height: 816 };
  const big = groupPlan('grid', Array(5).fill(cards[1]), 1, 5);
  const small = groupPlan('grid', Array(5).fill(cards[1]), 1, 1);
  const current = { x: 160 - big.width, y: 30, width: big.width, height: big.height };
  const recovered = frameBounds(current, big, small, area, true, (b) => b.x + b.width >= 48);
  assert.deepEqual(recovered, { x: 1192, y: 16, width: small.width, height: small.height });
  assert.equal(frameBounds(current, big, small, area, true, () => true).x, current.x);
  const actual = { ...recovered, width: recovered.width + 2 };
  assert.equal(frameBounds(actual, small, small, area, true, () => true, { wanted: recovered, actual }), actual);
});

test('grid fixtures have deterministic identities, mixed providers and independent arrangements', () => {
  for (const name of ['custom-grid', 'custom-grid-3', 'custom-grid-single', 'custom-grid-four'] as const) {
    const mock = createMockSource(name);
    assert.deepEqual(mock.customGroups, createMockSource(name).customGroups);
    const accounts = [mock.folder!.dir, ...mock.extraWindows.map((w) => w.folder.dir)];
    const members = mock.customGroups!.flatMap((g) => g.order);
    if (mock.free) members.push(mock.free.account);
    assert.equal(members.length, accounts.length);
    assert.deepEqual(new Set(members), new Set(accounts));
    if (name !== 'custom-grid-single') {
      assert.ok(members.some((key) => key.startsWith('codex:')));
      assert.ok(mock.compactAccounts!.length > 0 && mock.compactAccounts!.length < members.length);
    }
  }
});
