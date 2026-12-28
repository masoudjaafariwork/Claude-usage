import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { collapsedPlan, groupPlan } from './group-core';
import { containsCard, dropPatch } from './group-drop';
import { frameBounds, framePlan } from './group-lifecycle';
import { groupPatch } from './group-management';
import { createCustomGroup, moveAccount, resolveGroups } from './group-membership';
import { DEFAULT_PRESENTATION, GROUP_ACCENTS, OPACITY_OPTIONS, presentation, sanitizePresentation } from './group-presentation';
import { createMockSource } from './mock';
import { SCALE_OPTIONS, SettingsStore, sanitizeSettings } from './settings';

const work = { id: 'w', name: 'Work', order: ['a', 'closed', 'codex:x'], layout: 'grid', columns: 3 };
const home = { id: 'h', name: 'Home', order: ['b'] };
const fixture = () => sanitizeSettings({
  groupMode: 'custom', opacity: 0.6, customGroups: [work, home, { id: 'empty', name: 'Empty' }],
  claudeCodeDirs: ['a', 'b', 'closed'], codexHomes: ['x'],
  windows: ['a', 'b', 'codex:x'].map((account) => ({ account, position: { x: 41, y: -7 } })),
});

test('older definitions and new empty groups start visible, unlocked and inheriting opacity', () => {
  for (const group of [...fixture().customGroups, ...createCustomGroup([], 'c', 'New')]) {
    assert.deepEqual(sanitizePresentation({ ...group }), DEFAULT_PRESENTATION);
    assert.deepEqual(presentation(fixture(), group), presentation(fixture()));
  }
});

test('presentation settings reject arbitrary CSS, numeric strings, truthy flags and unsupported percentages independently', () => {
  for (const opacity of [NaN, Infinity, -1, 0, 0.49, 0.75, '0.5', true, {}, 2]) {
    assert.deepEqual(sanitizePresentation({ opacity, accent: 'url(file:///)', locked: 'true', hidden: 1, collapsed: [] }), DEFAULT_PRESENTATION);
    assert.deepEqual(sanitizePresentation({ opacity, accent: 'rose', hidden: true }), { ...DEFAULT_PRESENTATION, accent: 'rose', hidden: true });
  }
  for (const opacity of [...OPACITY_OPTIONS, null]) for (const accent of GROUP_ACCENTS) {
    const raw = { ...DEFAULT_PRESENTATION, opacity, accent, collapsed: true };
    assert.deepEqual(sanitizePresentation(raw), raw);
  }
});

test('one policy for both windows across the visibility, lock and opacity combinations', () => {
  const flags = [false, true];
  for (const global of flags) for (const locked of flags) for (const hidden of flags) for (const collapsed of flags) {
    for (const opacity of [1, null, 0.5]) {
      const look = presentation({ locked: global, opacity: 0.6 }, { ...DEFAULT_PRESENTATION, locked, collapsed, hidden, opacity });
      assert.equal(look.locked, global || locked);
      assert.equal(look.opacity, opacity ?? 0.6);
      assert.equal(look.frame, !hidden);
      assert.equal(look.cards, !hidden && !collapsed);
      assert.equal(look.hover, !hidden && !global && !locked && opacity !== 1);
      assert.equal(look.draggable, !hidden && !collapsed && !global && !locked);
    }
  }
});

test('global hide suppresses clicks and hover without changing the saved recovery state', () => {
  const settings = fixture();
  for (const group of [undefined, DEFAULT_PRESENTATION, { ...DEFAULT_PRESENTATION, collapsed: true }]) {
    const hidden = presentation(settings, group, false);
    assert.deepEqual(hidden, { frame: false, cards: false, draggable: false, hover: false, locked: false, opacity: 0.6 });
    assert.equal(presentation(settings, group, true).cards, !group?.collapsed);
  }
  const action = { kind: 'presentation', id: 'w', key: 'hidden', previous: false, value: false } as const;
  assert.deepEqual(groupPatch(settings, action), { customGroups: settings.customGroups });
  settings.customGroups[0]!.hidden = true;
  assert.equal(groupPatch(settings, action), null);
  assert.equal(presentation(settings, settings.customGroups[0], true).frame, false);
});

test('presentation commands validate id, previous choice and mode, retaining concurrent edits', () => {
  const state = fixture();
  const action = { kind: 'presentation', id: 'w', key: 'accent', previous: 'default', value: 'blue' } as const;
  const changed = { ...state, customGroups: moveAccount(state, 'b', 'w') };
  const patch = groupPatch(changed, action)!;
  assert.deepEqual(patch.customGroups![0], { ...changed.customGroups[0], accent: 'blue' });
  assert.equal(groupPatch({ ...changed, ...patch }, action), null);
  assert.equal(groupPatch({ ...state, groupMode: 'auto' }, action), null);
  assert.equal(groupPatch(state, { ...action, id: 'gone' }), null);
  assert.equal(groupPatch(state, { ...action, value: 'raw' as 'blue' }), null);
  assert.equal(groupPatch(state, { ...action, key: 'opacity', previous: null, value: 0.63 }), null);
  assert.equal(groupPatch(state, { ...action, key: 'hidden', previous: false, value: 1 as unknown as true }), null);
  assert.ok(groupPatch(state, { ...action, id: 'empty' }));
});

test('Compact All and Expand All update only open members in one windows patch, even while suppressed', () => {
  const state = fixture();
  Object.assign(state.customGroups[0]!, { locked: true, hidden: true, collapsed: true });
  const action = { kind: 'compact', id: 'w', compact: true } as const;
  const patch = groupPatch(state, action)!;
  assert.deepEqual(patch, { windows: state.windows.map((w) => ({ ...w, compact: w.account !== 'b' })) });
  const next = { ...state, ...patch };
  assert.equal(groupPatch(next, action), null);
  assert.equal(groupPatch(state, { ...action, id: 'empty' }), null);
  assert.deepEqual(groupPatch(next, { ...action, compact: false }), { windows: state.windows });
  assert.deepEqual(next.customGroups[0]!.order, work.order);
});

test('restart, mode switches, close/reopen and menu transfer preserve independent presentation', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'group-presentation-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const path = join(dir, 'settings.json');
  const store = new SettingsStore(path);
  const state = fixture();
  const prefs = { opacity: 0.8, accent: 'violet', collapsed: true, hidden: true, locked: true } as const;
  Object.assign(state.customGroups[0]!, prefs);
  store.update(state);
  store.update(groupPatch(state, { kind: 'compact', id: 'w', compact: true })!);
  for (const groupMode of ['free', 'auto', 'custom'] as const) store.update({ groupMode });
  store.flush();
  const restored = new SettingsStore(path);
  assert.deepEqual(restored.get(), store.get());
  assert.equal(restored.get().windows[0]!.compact, true);
  assert.equal(resolveGroups(restored.get(), [{ account: 'b' }]).length, 1);
  const joined = moveAccount(restored.get(), 'b', 'w');
  const latest = restored.update({ customGroups: joined });
  const live = latest.windows.map(({ account }) => ({ account, win: { isDestroyed: () => false } }));
  const { packed, free } = framePlan(latest, live);
  assert.equal(free.length, 0);
  assert.equal(packed.size, 1);
  assert.deepEqual(packed.get('w')!.group.members, ['a', 'codex:x', 'b']);
  assert.deepEqual(sanitizePresentation({ ...joined[0] }), prefs);
  assert.deepEqual(sanitizePresentation({ ...joined[1] }), DEFAULT_PRESENTATION);
  restored.flush();
});

for (const flag of ['hidden', 'collapsed', 'locked'] as const) {
  test(flag + ' invalidates both sides of stale drops, including detach, while retaining menu assignment', () => {
    const state = fixture();
    const group = resolveGroups(state)[1]!;
    const size = { width: 312, height: 240 };
    const plan = groupPlan(group.layout, [size], 1);
    const bounds = { x: 10, y: -15, width: plan.width, height: plan.height };
    const target = { group, bounds, slots: plan.slots, eligible: true, activation: 0 };
    assert.ok(dropPatch(state, 'a', 'w', target, bounds));
    state.customGroups[1]![flag] = true;
    assert.equal(dropPatch(state, 'a', 'w', target, bounds), undefined);
    assert.ok(groupPatch(state, { kind: 'move', card: { account: 'a', source: 'w' }, destination: 'h' }));
    state.customGroups[1]![flag] = false;
    state.customGroups[0]![flag] = true;
    assert.equal(dropPatch(state, 'a', 'w', target, bounds), undefined);
    assert.equal(dropPatch(state, 'a', 'w', undefined, bounds), undefined);
  });
}

test('collapsed headers have no slots and remain reachable at every Size, even after an oversized grid', () => {
  const area = { x: -460, y: 0, width: 460, height: 350 };
  const expanded = { ...area, width: 712, height: 880 };
  for (const scale of SCALE_OPTIONS) {
    const header = collapsedPlan(scale);
    assert.deepEqual(header, { width: Math.round(328 * scale), height: Math.round(40 * scale), slots: [] });
    const bounds = frameBounds(expanded, expanded, header, area, true);
    assert.equal(bounds.x, area.x);
    assert.equal(bounds.y, area.y);
    assert.ok(containsCard(bounds, bounds));
    assert.ok(!containsCard(bounds, { ...bounds, y: bounds.y + bounds.height / 2 }));
  }
});

test('control fixtures include five assigned accounts, a hidden group and a collapsed long RTL label', () => {
  for (const name of ['custom-controls', 'custom-folded'] as const) {
    const groups = createMockSource(name, 1).customGroups!;
    assert.equal(new Set(groups.flatMap((g) => g.order)).size, 5);
    assert.deepEqual(groups.map((g) => [g.locked, g.hidden, g.collapsed]), [
      [true, false, name === 'custom-folded'], [false, false, true], [false, true, false],
    ]);
    if (name === 'custom-folded') assert.ok(groups[1]!.name.length > 40);
  }
});
