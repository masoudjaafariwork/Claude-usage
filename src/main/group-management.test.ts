import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { cardTarget, GROUP_MODES, GroupEdit, groupLabels, groupPatch, validAction, type NameRequest } from './group-management';
import { resolveGroups, validateGroupName, type CustomGroup } from './group-membership';
import { DEFAULT_PRESENTATION } from './group-presentation';
import { sanitizeSettings, SettingsStore } from './settings';

const a = '/a';
const b = '/b';
const closed = '/closed';
const chat = 'codex:/chat';
const work: CustomGroup = { ...DEFAULT_PRESENTATION, columns: 2, id: 'w', name: 'Work', order: [closed, a], layout: 'horizontal', position: { x: 50, y: 30 } };
const home: CustomGroup = { ...DEFAULT_PRESENTATION, columns: 2, id: 'h', name: 'Home', order: [chat], layout: 'vertical', position: { x: -300, y: 60 } };
const fixture = () => sanitizeSettings({
  groupMode: 'custom',
  groups: { claude: { on: false, layout: 'horizontal', order: [b, a], position: { x: 90, y: 20 } } },
  customGroups: [work, home],
  claudeCodeDirs: [a, b, closed],
  codexHomes: ['/chat'],
  windows: [a, b, chat].map((account) => ({ account, compact: true, position: { x: 20, y: 30 } })),
});
const card = { account: a, source: work.id };
const create: NameRequest = { kind: 'create', card };
const rename: NameRequest = { kind: 'rename', id: work.id, name: work.name };
const id = () => 'new';

test('mode selections change only the policy, with one active choice through a round trip', () => {
  const settings = fixture();
  const original = fixture();
  assert.deepEqual(GROUP_MODES, ['auto', 'free', 'custom']);
  for (const mode of ['free', 'auto', 'custom'] as const) {
    const patch = groupPatch(settings, { kind: 'mode', mode });
    assert.deepEqual(patch, { groupMode: mode });
    Object.assign(settings, patch);
    assert.deepEqual(GROUP_MODES.filter((m) => !validAction(settings, { kind: 'mode', mode: m })), [mode]);
    assert.deepEqual(settings, { ...original, groupMode: mode });
    assert.equal(resolveGroups(settings).length, mode === 'custom' ? 2 : 0);
  }
});

test('labels include empty and closed groups, distinguishing duplicate and truncated names by definition', () => {
  const { customGroups: [first, second] } = fixture();
  const groups = [first!, { ...second!, name: 'Work', order: [] },
    { ...first!, id: 'x', name: '🌍'.repeat(45), order: [closed] },
    { ...first!, id: 'y', name: '🌍'.repeat(44) + 'a', order: [] }];
  const labels = groupLabels(groups, new Set([a]));
  assert.deepEqual(labels.map(({ group }) => group.id), ['w', 'h', 'x', 'y']);
  assert.deepEqual(labels.slice(0, 2).map((e) => e.label), ['#1 · Work — 1 open of 2', '#2 · Work — Empty']);
  assert.match(labels[2]!.label, /… — 0 open of 1$/);
  assert.equal(new Set(labels.map((e) => e.label)).size, 4);
});

test('a name containing a menu ordinal cannot collide with disambiguated groups', () => {
  const names = ['Work', 'Work', '#1 · Work', '#3 · #1 · Work'];
  const groups = names.map((name, i) => ({ ...work, id: String(i), name, order: [] }));
  const labels = groupLabels(groups, new Set());
  assert.equal(new Set(labels.map((e) => e.label)).size, names.length);
  assert.deepEqual(labels.map((e) => e.group.name), names);
});

test('tray creation allows a duplicate name and no members or active frame', () => {
  const state = fixture();
  const result = new GroupEdit({ kind: 'create', card: null }).submit(state, ' Work ', id);
  assert.deepEqual(result, { customGroups: [work, home, { ...home, name: 'Work', id: 'new', position: null, order: [] }] });
  assert.deepEqual(resolveGroups({ ...state, ...result }), resolveGroups(state));
});

test('card creation returns one complete transfer, preserving the closed slot and unrelated definition', () => {
  const state = fixture();
  const result = new GroupEdit(create).submit(state, '  پژوهش  ', id);
  assert.deepEqual(state, fixture());
  assert.deepEqual(result, { customGroups: [
    { ...work, order: [closed] }, home, { ...DEFAULT_PRESENTATION, id: 'new', name: 'پژوهش', columns: 2, layout: 'vertical', position: null, order: [a] },
  ] });
  assert.deepEqual(resolveGroups({ ...state, ...result }).map((g) => g.members), [[chat], [a]]);
  assert.equal(new GroupEdit(create).submit(state, 'Name', () => 'h'), null);
});

test('empty, non-string, control and overlong input can be corrected before the only successful submit', () => {
  const edit = new GroupEdit(create);
  const state = fixture();
  for (const value of [null, {}, 12, '', ' \t ', 'a\nb', 'a\x7fb', 'a\x00b', '🌍'.repeat(50) + 'a']) {
    assert.ok('error' in edit.submit(state, value, id)!);
  }
  const boundary = '🌍'.repeat(50);
  assert.deepEqual(validateGroupName(' ' + boundary + ' '), { name: boundary });
  assert.ok('customGroups' in edit.submit(state, boundary, id)!);
  assert.equal(edit.submit(state, 'Duplicate', () => assert.fail()), null);
});

test('cancellation and stale submissions never write or consume a fresh ID', () => {
  const state = fixture();
  const edit = new GroupEdit(create);
  edit.cancel();
  assert.equal(edit.submit(state, 'Ignored', () => assert.fail()), null);
  for (const stale of [
    { ...state, groupMode: 'free' as const }, { ...state, windows: [] }, { ...state, claudeCodeDirs: [] },
    { ...state, customGroups: [] },
  ]) {
    const session = new GroupEdit(create);
    assert.equal(session.submit(stale, 'Ignored', () => assert.fail()), null);
    assert.equal(session.submit(state, 'Late', id), null);
  }
  assert.deepEqual(state, fixture());
});

test('rename retains the latest layout, position, order and ID, and cannot overwrite a newer rename', () => {
  const state = fixture();
  const updated = { ...state.customGroups[0]!, order: [a, closed], position: null, layout: 'vertical' as const };
  state.customGroups[0] = updated;
  const result = new GroupEdit(rename).submit(state, ' <Work & Home> ', () => assert.fail());
  assert.deepEqual(result, { customGroups: [{ ...updated, name: '<Work & Home>' }, home] });
  assert.equal(new GroupEdit(rename).submit({ ...state, ...result }, 'Older', id), null);
  assert.equal(new GroupEdit(rename).submit({ ...state, customGroups: [] }, 'Deleted', id), null);
});

test('only an open known account has a card target, and a stale source or destination rejects a move', () => {
  const state = fixture();
  for (const key of [null, closed, '/unknown']) assert.equal(cardTarget(state, key), null);
  assert.deepEqual(cardTarget(state, b), { account: b, source: null });
  assert.deepEqual(cardTarget(state, a), card);
  const move = { kind: 'move', card, destination: home.id } as const;
  const patch = groupPatch(state, move);
  assert.deepEqual(patch, { customGroups: [{ ...work, order: [closed] }, { ...home, order: [chat, a] }] });
  assert.equal(groupPatch(state, { ...move, destination: 'deleted' }), null);
  assert.equal(groupPatch({ ...state, ...patch }, { ...move, destination: null }), null);
  assert.equal(groupPatch({ ...state, groupMode: 'auto' }, move), null);
  assert.deepEqual(groupPatch(state, { ...move, destination: null }), { customGroups: [{ ...work, order: [closed] }, home] });
});

test('layout and ungroup target one definition even with only closed members', () => {
  const state = fixture();
  const action = { kind: 'layout', id: 'w', previous: 'horizontal', layout: 'vertical' } as const;
  state.windows = state.windows.filter((w) => w.account !== a);
  assert.deepEqual(groupPatch(state, action), { customGroups: [{ ...work, layout: 'vertical' }, home] });
  const result = groupPatch(state, { kind: 'ungroup', id: 'w' });
  assert.deepEqual(result, { customGroups: [home] });
  assert.equal(groupPatch({ ...state, ...result }, action), null);
  assert.equal(groupPatch({ ...state, ...result }, { kind: 'ungroup', id: 'w' }), null);
});

test('menu edits survive a settings restart with inactive provider settings and closed members intact', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'group-menu-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = join(dir, 'settings.json');
  const store = new SettingsStore(file);
  store.update(fixture());
  const patch = new GroupEdit(rename).submit(store.get(), 'Team', id);
  assert.ok(patch && 'customGroups' in patch);
  store.update(patch);
  store.update(groupPatch(store.get(), { kind: 'mode', mode: 'free' })!);
  store.flush();
  assert.deepEqual(new SettingsStore(file).get(), { ...fixture(), groupMode: 'free', customGroups: [{ ...work, name: 'Team' }, home] });
});
