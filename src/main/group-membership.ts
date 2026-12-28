// Phase 15: saved membership includes closed accounts. Only open accounts occupy frame slots.
import type { CustomGroupLayout, Provider } from '../shared/types';
import { codexKey, isCodexKey, providerOf } from './codex-accounts';
import {
  DEFAULT_GRID_COLUMNS, GROUP_MIN_WINDOWS, GROUP_PROVIDERS, movedKey, orderedKeys, sanitizeFrame, validColumns, type GroupSettings,
} from './group-core';
import { DEFAULT_PRESENTATION, sanitizePresentation, type GroupPresentation } from './group-presentation';
import type { Settings } from './settings';

export type GroupMode = 'auto' | 'free' | 'custom';

export interface CustomGroup extends GroupPresentation, Pick<GroupSettings, 'position'> {
  id: string;
  name: string;
  layout: CustomGroupLayout;
  /** Retained in all layouts, including when every member is closed. */
  columns: number;
  /** All assigned account keys, including closed ones, in slot order. */
  order: string[];
}

type Accounts = Pick<Settings, 'claudeCodeDirs' | 'codexHomes'>;

/** The same account keys for window validation, assignment and cleanup on folder removal. */
export function knownAccountKeys({ claudeCodeDirs, codexHomes }: Accounts): Set<string> {
  return new Set([...claudeCodeDirs.filter((dir) => !isCodexKey(dir)), ...codexHomes.map(codexKey)]);
}

// The caller supplies a fresh token (e.g. a UUID). A colon is reserved for Auto frame IDs.
const validId = (id: unknown): id is string => typeof id === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(id);

/** The editor and settings reader accept exactly the same trimmed names. */
export function validateGroupName(value: unknown): { name: string } | { error: string } {
  const name = typeof value === 'string' ? value.trim() : '';
  if (!name) return { error: 'Enter a group name.' };
  if (name.length > 100) return { error: 'Use at most 100 characters.' };
  if (/[\x00-\x1f\x7f]/.test(name)) return { error: 'Remove control characters from the name.' };
  return { name };
}

function groupName(value: unknown): string | null {
  const result = validateGroupName(value);
  return 'name' in result ? result.name : null;
}

/** First valid definition per ID wins. Each known account can be claimed only once, in file order. */
export function sanitizeCustomGroups(value: unknown, known: ReadonlySet<string>): CustomGroup[] {
  if (!Array.isArray(value)) return [];
  const groups: CustomGroup[] = [];
  const ids = new Set<string>();
  const available = new Set(known);
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const g = item as Record<string, unknown>;
    const name = groupName(g.name);
    if (!validId(g.id) || ids.has(g.id) || !name) continue;
    ids.add(g.id);
    const order: string[] = [];
    if (Array.isArray(g.order)) {
      for (const key of g.order) {
        if (typeof key === 'string' && available.delete(key)) order.push(key);
      }
    }
    const frame = sanitizeFrame(g);
    groups.push({
      ...sanitizePresentation(g), id: g.id, name, layout: g.layout === 'grid' ? 'grid' : frame.layout, position: frame.position,
      columns: validColumns(g.columns) ? g.columns : DEFAULT_GRID_COLUMNS, order,
    });
  }
  return groups;
}

export function createCustomGroup(groups: CustomGroup[], id: string, label: string): CustomGroup[] {
  const name = groupName(label);
  if (!validId(id) || !name || groups.some((g) => g.id === id)) return groups;
  return [...groups, { ...DEFAULT_PRESENTATION, id, name, layout: 'vertical', position: null, columns: DEFAULT_GRID_COLUMNS, order: [] }];
}

export function renameCustomGroup(groups: CustomGroup[], id: string, label: string): CustomGroup[] {
  const name = groupName(label);
  if (!name) return groups;
  return groups.map((g) => g.id === id ? { ...g, name } : g);
}

/** Ungrouping frees the accounts in place. Window and account settings are independent. */
export function removeCustomGroup(groups: CustomGroup[], id: string): CustomGroup[] {
  return groups.filter((g) => g.id !== id);
}

export function customGroupForAccount(groups: readonly CustomGroup[], account: string | null): CustomGroup | undefined {
  return account === null ? undefined : groups.find((g) => g.order.includes(account));
}

/**
 * Assign, transfer, reorder or detach (destination null) with one customGroups update.
 * The index is in the destination's saved order, including closed accounts. Without an index a
 * new member joins at the end and an existing member stays put. A stale target changes nothing.
 */
export function moveAccount(
  settings: Accounts & Pick<Settings, 'customGroups'>,
  account: string | null,
  destination: string | null,
  index?: number,
): CustomGroup[] {
  const groups = settings.customGroups;
  if (account === null || !knownAccountKeys(settings).has(account)) return groups;
  if (index !== undefined && !Number.isInteger(index)) return groups;
  const target = groups.find((g) => g.id === destination);
  if (destination !== null && !target) return groups;
  const source = customGroupForAccount(groups, account);
  if (source === target) {
    if (!source || index === undefined) return groups;
    const order = movedKey(source.order, source.order.indexOf(account), index);
    return groups.map((g) => g === source ? { ...g, order } : g);
  }
  return groups.map((g) => {
    if (g === source) return { ...g, order: g.order.filter((key) => key !== account) };
    if (g !== target) return g;
    const order = [...g.order];
    order.splice(Math.max(0, index ?? order.length), 0, account);
    return { ...g, order };
  });
}

/** A frame and its open members. Never save this subset over the definition's order. */
export type ResolvedGroup = Pick<GroupSettings, 'position'> & {
  id: string;
  members: string[];
} & (
  | { mode: 'auto'; provider: Provider; layout: GroupSettings['layout'] }
  | ({ mode: 'custom' } & Omit<CustomGroup, 'order'>)
);

/** Pass live overlays during a sync, or use the saved windows at startup. */
export function resolveGroups(
  settings: Readonly<Settings>,
  windows: readonly { account: string | null }[] = settings.windows,
): ResolvedGroup[] {
  if (settings.groupMode === 'free') return [];
  const known = knownAccountKeys(settings);
  const open = new Set<string>();
  for (const { account } of windows) {
    if (account !== null && known.has(account)) open.add(account);
  }
  const active: ResolvedGroup[] = [];
  if (settings.groupMode === 'custom') {
    for (const { order, ...definition } of settings.customGroups) {
      const members = order.filter((key) => open.delete(key));
      if (members.length) active.push({ mode: 'custom', ...definition, members });
    }
  } else {
    for (const provider of GROUP_PROVIDERS) {
      const { on, layout, position, order } = settings.groups[provider];
      if (!on) continue;
      const keys = [...open].filter((key) => providerOf(key) === provider);
      if (keys.length < GROUP_MIN_WINDOWS) continue;
      active.push({ mode: 'auto', id: `auto:${provider}`, provider, layout, position, members: orderedKeys(keys, order) });
    }
  }
  return active;
}

export function groupForAccount(active: readonly ResolvedGroup[], account: string | null): ResolvedGroup | undefined {
  return account === null ? undefined : active.find((g) => g.members.includes(account));
}
