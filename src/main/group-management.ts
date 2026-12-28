// Menu snapshots describe intent. Always apply them to the latest settings, including closed members.
import type { CustomGroupLayout } from '../shared/types';
import { GROUP_LAYOUTS, MAX_GRID_COLUMNS, validColumns } from './group-core';
import {
  createCustomGroup, customGroupForAccount, knownAccountKeys, moveAccount, removeCustomGroup,
  renameCustomGroup, validateGroupName, type CustomGroup, type GroupMode,
} from './group-membership';
import { DEFAULT_PRESENTATION, sanitizePresentation, type GroupPresentation } from './group-presentation';
import type { Settings } from './settings';

export const GROUP_MODES: readonly GroupMode[] = ['auto', 'free', 'custom'];

export type CardTarget = { account: string; source: string | null };
export type NameRequest = { kind: 'create'; card: CardTarget | null } | { kind: 'rename'; id: string; name: string };
type PresentationAction = {
  [K in keyof GroupPresentation]: { kind: 'presentation'; id: string; key: K; previous: GroupPresentation[K]; value: GroupPresentation[K] }
}[keyof GroupPresentation];

export type GroupAction =
  | PresentationAction
  | { kind: 'compact'; id: string; compact: boolean }
  | { kind: 'mode'; mode: GroupMode }
  | NameRequest
  | { kind: 'move'; card: CardTarget; destination: string | null }
  | { kind: 'layout'; id: string; previous: CustomGroupLayout; layout: CustomGroupLayout }
  | { kind: 'columns'; id: string; previous: number; columns: number }
  | { kind: 'ungroup'; id: string };

export function cardTarget(settings: Readonly<Settings>, account: string | null): CardTarget | null {
  if (!account || !knownAccountKeys(settings).has(account) || !settings.windows.some((w) => w.account === account)) return null;
  return { account, source: customGroupForAccount(settings.customGroups, account)?.id ?? null };
}

/** Keep short labels unique even after truncation, in the same order on cards and in the tray. */
export function groupLabels(groups: readonly CustomGroup[], open: ReadonlySet<string | null>) {
  const names = groups.map(({ name }) => {
    const chars = Array.from(name);
    return chars.length > 40 ? chars.slice(0, 39).join('') + '…' : name;
  });
  return groups.map((group, i) => {
    const name = names[i]!;
    // A literal "#1 · Work" must not masquerade as the first of two Work groups.
    const numbered = names.indexOf(name) !== names.lastIndexOf(name) || /^#\d+ · /.test(name);
    const count = group.order.filter((key) => open.has(key)).length;
    const info = group.order.length ? `${count} open of ${group.order.length}` : 'Empty';
    return { group, label: `${numbered ? `#${i + 1} · ` : ''}${name} — ${info}` };
  });
}

export function validAction(settings: Readonly<Settings>, action: GroupAction): boolean {
  if (action.kind === 'mode') return GROUP_MODES.includes(action.mode) && action.mode !== settings.groupMode;
  if (settings.groupMode !== 'custom') return false;
  const groups = settings.customGroups;
  if ('card' in action) {
    const { card } = action;
    if (card && cardTarget(settings, card.account)?.source !== card.source) return false;
    return action.kind === 'create' || (action.destination !== action.card.source &&
      (action.destination === null || groups.some((g) => g.id === action.destination)));
  }
  const group = groups.find((g) => g.id === action.id);
  if (!group) return false;
  if (action.kind === 'presentation') {
    const { key, previous, value } = action;
    // Show may also recover this group alone after a global hide.
    return Object.hasOwn(DEFAULT_PRESENTATION, key) && group[key] === previous &&
      (previous !== value || (key === 'hidden' && !value)) && sanitizePresentation({ [key]: value })[key] === value;
  }
  if (action.kind === 'compact') return typeof action.compact === 'boolean' &&
    settings.windows.some((w) => w.account && group.order.includes(w.account) && w.compact !== action.compact);
  if (action.kind === 'rename') return group.name === action.name;
  if (action.kind === 'columns') {
    return group.layout === 'grid' && group.columns === action.previous &&
      validColumns(action.columns) && action.columns !== group.columns;
  }
  if (action.kind === 'layout') {
    return group.layout === action.previous && action.layout !== group.layout &&
      (action.layout === 'grid' || GROUP_LAYOUTS.includes(action.layout));
  }
  return action.kind === 'ungroup';
}

/** Common counts are one click away. Larger choices fit in short native submenus. */
export function columnChoices(selected: number) {
  const ranges = [];
  for (let first = 1; first <= MAX_GRID_COLUMNS; first += 8) {
    const last = Math.min(first + 7, MAX_GRID_COLUMNS);
    const values = Array.from({ length: last - first + 1 }, (_, i) => first + i);
    ranges.push({ label: `${first}–${last}`, values, active: values.includes(selected) });
  }
  return ranges;
}

export function groupPatch(settings: Readonly<Settings>, action: Exclude<GroupAction, NameRequest>): Partial<Settings> | null {
  if (!validAction(settings, action)) return null;
  const groups = settings.customGroups;
  switch (action.kind) {
    case 'presentation': return {
      customGroups: groups.map((g) => g.id === action.id ? { ...g, [action.key]: action.value } : g),
    };
    case 'compact': {
      const keys = new Set(groups.find((g) => g.id === action.id)!.order);
      return { windows: settings.windows.map((w) => w.account && keys.has(w.account) ? { ...w, compact: action.compact } : w) };
    }
    case 'mode': return { groupMode: action.mode };
    case 'move': return { customGroups: moveAccount(settings, action.card.account, action.destination) };
    case 'ungroup': return { customGroups: removeCustomGroup(groups, action.id) };
    case 'layout': return { customGroups: groups.map((g) => g.id === action.id ? { ...g, layout: action.layout } : g) };
    case 'columns': return { customGroups: groups.map((g) => g.id === action.id ? { ...g, columns: action.columns } : g) };
  }
}

/** A single editor can retry invalid text, but can commit at most one complete operation. */
export class GroupEdit {
  private done = false;

  constructor(readonly request: NameRequest) {}

  cancel(): void {
    this.done = true;
  }

  submit(settings: Readonly<Settings>, value: unknown, freshId: () => string): { customGroups: CustomGroup[] } | { error: string } | null {
    if (this.done) return null;
    const action = this.request;
    if (!validAction(settings, action)) {
      this.cancel();
      return null;
    }
    const result = validateGroupName(value);
    if ('error' in result) return result;
    this.done = true;
    const groups = settings.customGroups;
    if (action.kind === 'rename') return { customGroups: renameCustomGroup(groups, action.id, result.name) };
    const id = freshId();
    const created = createCustomGroup(groups, id, result.name);
    if (created === groups) return null;
    return { customGroups: action.card ? moveAccount({ ...settings, customGroups: created }, action.card.account, id) : created };
  }
}
