import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { groupsOf } from './group-core';
import {
  createCustomGroup,
  customGroupForAccount,
  groupForAccount,
  moveAccount,
  removeCustomGroup,
  renameCustomGroup,
  resolveGroups,
} from './group-membership';
import { DEFAULT_PRESENTATION } from './group-presentation';
import { DEFAULT_SETTINGS, SettingsStore, sanitizeSettings } from './settings';

const a = '/claude/a';
const b = '/claude/b';
const c = '/claude/c';
const x = 'codex:/chat/x';
const y = 'codex:/chat/y';
const accounts = { claudeCodeDirs: [a, b, c], codexHomes: ['/chat/x', '/chat/y'] };
const windows = (...keys: (string | null)[]) => keys.map((account) => ({ account }));

// 2.3.0 has provider settings but no groupMode or customGroups.
const legacy = {
  ...accounts,
  windows: windows(a, b, x, y, null),
  groups: {
    claude: { on: true, layout: 'horizontal', position: { x: -800, y: 120 }, order: [b, a] },
    codex: { on: false, layout: 'vertical', position: null, order: [y, x] },
  },
};
const work = { ...DEFAULT_PRESENTATION, id: 'g1', name: 'Work', columns: 2, layout: 'horizontal', position: { x: 30, y: -70 }, order: [x, a] };
const personal = { ...DEFAULT_PRESENTATION, id: 'g2', name: 'Personal', columns: 2, layout: 'vertical', position: null, order: [c, b] };
const custom = () => sanitizeSettings({
  ...legacy,
  groupMode: 'custom',
  windows: windows(a, b, c, x, y, null),
  customGroups: [work, personal],
});

test('2.3.0 settings retain both provider choices and their order and position after a restart', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'claude-usage-groups-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'settings.json');
  writeFileSync(file, JSON.stringify(legacy));
  const store = new SettingsStore(file);
  assert.equal(store.get().groupMode, 'auto');
  assert.deepEqual(store.get().customGroups, []);
  assert.deepEqual(store.get().groups, legacy.groups);
  assert.deepEqual(resolveGroups(store.get()), [{
    id: 'auto:claude', mode: 'auto', provider: 'claude', members: [b, a],
    layout: 'horizontal', position: { x: -800, y: 120 },
  }]);
  store.flush();
  const restarted = new SettingsStore(file);
  assert.deepEqual(restarted.get(), store.get());
  restarted.update({ groupMode: 'custom', customGroups: custom().customGroups });
  restarted.flush();
  const saved = readFileSync(file, 'utf8');
  const again = new SettingsStore(file);
  assert.deepEqual(again.get().customGroups, [work, personal], 'c is closed but still known');
  assert.deepEqual(again.get().groups, legacy.groups);
  assert.equal(again.get().groupMode, 'custom');
  again.flush();
  assert.equal(readFileSync(file, 'utf8'), saved);
});

test('a missing or truncated file recovers and a partial group survives a disk round trip', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'claude-usage-partial-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'settings.json');
  const defaults = new SettingsStore(null).get();
  assert.deepEqual(new SettingsStore(file).get(), defaults);
  writeFileSync(file, '{"groupMode":"custom","customGroups":[');
  assert.deepEqual(new SettingsStore(file).get(), defaults);
  writeFileSync(file, JSON.stringify({
    ...legacy, groupMode: 'custom', customGroups: [{ id: 'g1', name: 'Work', order: [x, a] }],
  }));
  const store = new SettingsStore(file);
  assert.deepEqual(store.get().groups, legacy.groups);
  assert.deepEqual(store.get().customGroups, [{ ...work, layout: 'vertical', position: null }]);
  store.flush();
  assert.deepEqual(new SettingsStore(file).get(), store.get());
});

test('fresh, missing and malformed group settings default to Auto with no custom groups', () => {
  for (const raw of [DEFAULT_SETTINGS, undefined, null, {}, { groupMode: 'Custom', customGroups: {} },
    { groupMode: 1, customGroups: [null, [], false, 'bad', {}, { name: 'No ID' }, { id: 'missing-name' }] }]) {
    const settings = sanitizeSettings(raw);
    assert.equal(settings.groupMode, 'auto');
    assert.deepEqual(settings.customGroups, []);
    assert.deepEqual(settings.groups, groupsOf('vertical'));
  }
});

test('invalid definitions and duplicate IDs cannot claim keys, and the first valid membership wins', () => {
  const settings = sanitizeSettings({
    ...accounts,
    customGroups: [
      { ...work, id: 'auto:claude' }, { ...work, id: 'auto:codex' }, { ...work, id: ' ' },
      { ...work, id: 4 }, { ...work, name: '  ' }, { ...work, name: 7 },
      { ...work, name: '  Work  ', order: [null, '/gone', x, x, 12, a, 'codex:/gone', '/chat/x', 'codex:default'] },
      { ...work, order: [c, y] },
      { ...personal, order: [a, c, x, c, b] },
      { id: 'g3', name: 'Work', order: [y] },
    ],
  });
  assert.deepEqual(settings.customGroups, [work, personal, { ...personal, id: 'g3', name: 'Work', order: [y] }]);
  assert.deepEqual(sanitizeSettings(JSON.parse(JSON.stringify(settings))), settings);
});

test('unreadable order, layout and position fall back independently and valid coordinates round to DIPs', () => {
  const settings = sanitizeSettings({
    ...accounts,
    windows: [{ account: a, position: { x: -0.4, y: 3 } }],
    groups: { claude: { position: { x: 2, y: -0.1 } } },
    customGroups: [
      { ...work, layout: 'diagonal', order: 'bad', position: { x: Infinity, y: 2 } },
      { ...personal, position: { x: -5.9, y: 30.2 }, order: [...Array(60).fill('/gone'), c, b] },
      { id: 'g3', name: 'Edge', position: { x: -0.3, y: 0 } },
    ],
  });
  assert.deepEqual(settings.customGroups, [
    { ...work, layout: 'vertical', order: [], position: null },
    { ...personal, position: { x: -6, y: 30 } },
    { ...DEFAULT_PRESENTATION, id: 'g3', name: 'Edge', columns: 2, layout: 'vertical', position: { x: 0, y: 0 }, order: [] },
  ]);
  assert.deepEqual(sanitizeSettings(JSON.parse(JSON.stringify(settings))), settings);
});

test('Auto uses distinct open windows per provider, appends unranked accounts and respects mock defaults', () => {
  const settings = sanitizeSettings({ ...legacy, groups: { claude: { order: [c, '/gone'] } } });
  assert.deepEqual(resolveGroups(settings, windows(a, null, a, '/gone', x)), []);
  const active = resolveGroups(settings, windows(a, b, c, x, y, null));
  assert.deepEqual(active.map((g) => [g.id, g.members]), [['auto:claude', [c, a, b]], ['auto:codex', [x, y]]]);
  assert.equal(groupForAccount(active, x)?.id, 'auto:codex');
  assert.equal(groupForAccount(active, null), undefined);
  assert.deepEqual(resolveGroups({ ...settings, groups: groupsOf(null) }), []);
  assert.deepEqual(resolveGroups({ ...settings, groups: groupsOf('horizontal') }).map((g) => g.layout), ['horizontal', 'horizontal']);
});

test('Custom resolves mixed and same-provider groups in saved order, leaving unassigned and null windows free', () => {
  const active = resolveGroups(custom());
  assert.deepEqual(active, [
    { ...DEFAULT_PRESENTATION, mode: 'custom', id: 'g1', name: 'Work', columns: 2, layout: 'horizontal', position: work.position, members: [x, a] },
    { ...DEFAULT_PRESENTATION, mode: 'custom', id: 'g2', name: 'Personal', columns: 2, layout: 'vertical', position: null, members: [c, b] },
  ]);
  assert.equal(groupForAccount(active, a), groupForAccount(active, x));
  assert.equal(groupForAccount(active, b)?.id, 'g2');
  assert.equal(groupForAccount(active, y), undefined);
  assert.equal(groupForAccount(active, null), undefined);
  assert.deepEqual(resolveGroups({ ...custom(), customGroups: [] }), []);
});

test('Custom → Free → Auto → Custom preserves both configurations and window coordinates', () => {
  const original = custom();
  original.windows = original.windows.map((w) => ({ ...w, position: { x: 17, y: 83 } }));
  const free = sanitizeSettings({ ...original, groupMode: 'free' });
  assert.deepEqual(resolveGroups(free), []);
  const auto = sanitizeSettings({ ...free, groupMode: 'auto' });
  assert.deepEqual(resolveGroups(auto).map((g) => g.members), [[b, a, c]]);
  const restored = sanitizeSettings(JSON.parse(JSON.stringify({ ...auto, groupMode: 'custom' })));
  assert.deepEqual(restored, original);
  assert.deepEqual(resolveGroups(restored), resolveGroups(original));
});

test('closing windows leaves a single member or no frame and reopening restores the original slots', () => {
  const original = custom();
  const closed = sanitizeSettings({ ...original, windows: windows(a, y) });
  assert.deepEqual(resolveGroups(closed).map((g) => g.members), [[a]]);
  assert.equal(groupForAccount(resolveGroups(closed), x), undefined);
  assert.equal(customGroupForAccount(closed.customGroups, x)?.id, 'g1');
  assert.deepEqual(closed.customGroups, original.customGroups);
  const reopened = sanitizeSettings({ ...closed, windows: windows(b, x, a, c) });
  assert.deepEqual(resolveGroups(reopened), resolveGroups(original));
});

test('forgetting closed accounts removes their assignments even outside Custom and leaves empty groups saved', () => {
  const store = new SettingsStore('', false);
  store.update({ ...custom(), groupMode: 'free' });
  store.update({ windows: store.get().windows.filter((w) => w.account === b) });
  assert.deepEqual(store.get().customGroups, [work, personal]);
  store.update({ claudeCodeDirs: [b], codexHomes: ['/chat/y'] });
  assert.deepEqual(store.get().customGroups, [{ ...work, order: [] }, { ...personal, order: [b] }]);
  store.update({ ...accounts, groupMode: 'custom', windows: custom().windows });
  assert.deepEqual(resolveGroups(store.get()).map((g) => g.members), [[b]]);
});

test('creation and rename keep IDs independent of names, reject invalid input and allow an empty group', () => {
  const groups = createCustomGroup(custom().customGroups, 'group-3', '  Work  ');
  assert.deepEqual(groups[2], { ...personal, id: 'group-3', name: 'Work', order: [] });
  assert.equal(resolveGroups({ ...custom(), customGroups: groups }).length, 2);
  for (const id of ['auto:claude', 'auto:codex', 'g1', '', 'bad id']) {
    assert.deepEqual(createCustomGroup(groups, id, 'New'), groups);
  }
  for (const name of ['', '  ', 'a\nb', 'x'.repeat(101)]) {
    assert.deepEqual(createCustomGroup(groups, 'new', name), groups);
    assert.deepEqual(renameCustomGroup(groups, 'g1', name), groups);
  }
  const renamed = renameCustomGroup(groups, 'g1', '  Team  ');
  assert.deepEqual(renamed[0], { ...work, name: 'Team' });
  assert.deepEqual(groups[0], work);
});

test('assignment, indexed transfer, same-group reorder and detach are atomic and leave the input unchanged', () => {
  const settings = custom();
  const assigned = moveAccount(settings, y, 'g1');
  assert.deepEqual(assigned[0]?.order, [x, a, y]);
  assert.deepEqual(moveAccount({ ...settings, customGroups: assigned }, a, 'g1'), assigned);
  const moved = moveAccount({ ...settings, customGroups: assigned }, a, 'g2', 1);
  assert.deepEqual(moved, [{ ...work, order: [x, y] }, { ...personal, order: [c, a, b] }]);
  const reordered = moveAccount({ ...settings, customGroups: moved }, b, 'g2', 0);
  assert.deepEqual(reordered[1]?.order, [b, c, a]);
  const detached = moveAccount({ ...settings, customGroups: reordered }, c, null);
  assert.deepEqual(detached[1]?.order, [b, a]);
  assert.deepEqual(settings.customGroups, [work, personal]);
  assert.deepEqual(assigned[0]?.order, [x, a, y]);
  assert.deepEqual(moved[1]?.order, [c, a, b]);
});

test('invalid or stale moves leave the original assignment intact', () => {
  const settings = custom();
  assert.deepEqual(moveAccount(settings, a, 'missing'), settings.customGroups);
  assert.deepEqual(moveAccount(settings, a, 'g2', NaN), settings.customGroups);
  assert.deepEqual(moveAccount(settings, '/unknown', 'g1'), settings.customGroups);
  assert.deepEqual(moveAccount(settings, null, 'g1'), settings.customGroups);
  assert.deepEqual(moveAccount(settings, y, null), settings.customGroups);
});

test('moving the last member preserves an empty source and the destination order includes closed accounts', () => {
  const settings = sanitizeSettings({
    ...custom(), windows: windows(a, b), customGroups: [{ ...work, order: [a] }, personal],
  });
  assert.deepEqual(resolveGroups(settings).map((g) => g.members), [[a], [b]]);
  const transferred = moveAccount(settings, a, 'g2', 0);
  assert.deepEqual(transferred, [{ ...work, order: [] }, { ...personal, order: [a, c, b] }]);
  const reordered = moveAccount({ ...settings, customGroups: transferred }, a, 'g2', 2);
  const next = { ...settings, customGroups: reordered };
  assert.deepEqual(resolveGroups(next).map((g) => g.members), [[b, a]]);
  assert.deepEqual(resolveGroups(next, windows(a, b, c)).map((g) => g.members), [[c, b, a]]);
});

test('ungrouping frees members without deleting accounts, windows or other groups', () => {
  const original = custom();
  const next = sanitizeSettings({ ...original, customGroups: removeCustomGroup(original.customGroups, 'g1') });
  assert.deepEqual(next, { ...original, customGroups: [personal] });
  assert.equal(groupForAccount(resolveGroups(next), x), undefined);
  assert.equal(customGroupForAccount(next.customGroups, a), undefined);
});
