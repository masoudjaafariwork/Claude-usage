// Frame decisions shared by the Electron lifecycle and tests. Only live windows occupy slots.
import { movedKey } from './group-core';
import { customGroupForAccount, moveAccount, resolveGroups, type ResolvedGroup } from './group-membership';
import type { Settings } from './settings';
import type { DesktopSet } from './virtual-desktops-core';
import { resizedBounds, type Rect } from './window-core';

interface Card {
  account: string | null;
  win: { isDestroyed(): boolean };
}

/** Definition order, then free windows in opening order. The same partition drives screenshots. */
export function framePlan<T extends Card>(settings: Readonly<Settings>, windows: readonly T[]) {
  const live = windows.filter((w) => !w.win.isDestroyed());
  const byKey = new Map(live.map((w) => [w.account, w]));
  const packed = new Map<string, { group: ResolvedGroup; members: T[] }>();
  for (const group of resolveGroups(settings, live)) {
    const members = group.members.map((key) => byKey.get(key)!);
    packed.set(group.id, { group, members });
    for (const key of group.members) byKey.delete(key);
  }
  return { packed, free: [...byKey.values()] };
}

/**
 * The first open member establishes a new group's set. On later syncs use a surviving member
 * from the previous layout, even when a new card takes slot zero. Null is a real choice (all).
 */
export function groupDesktops<T extends { account: string | null; view: { desktops: DesktopSet } }>(
  members: readonly T[], previous?: ResolvedGroup,
) {
  const previousKey = previous?.members.find((key) => members.some((m) => m.account === key));
  const source = members.find((m) => m.account === previousKey) ?? members[0]!;
  const set = source.view.desktops;
  // Two windows on the same set can have different last desktops while the user is outside it.
  const changes = members.filter((m) => {
    const joining = m !== source && m.account !== null && !previous?.members.includes(m.account);
    return (joining && set && set.length > 1) || JSON.stringify(m.view.desktops) !== JSON.stringify(set);
  });
  return { source, set, changes };
}

/** Move past the visible target in the saved list, retaining the relative order of closed accounts. */
export function reorderGroup(settings: Readonly<Settings>, group: ResolvedGroup, from: number, to: number): Partial<Settings> {
  const key = group.members[from];
  const target = group.members[to];
  if (!key || !target || from === to || settings.groupMode !== group.mode) return {};
  if (group.mode === 'auto') {
    const { groups } = settings;
    const order = movedKey(group.members, from, to);
    return { groups: { ...groups, [group.provider]: { ...groups[group.provider], order } } };
  }
  const saved = customGroupForAccount(settings.customGroups, key);
  if (saved?.id !== group.id || !saved.order.includes(target)) return {};
  return { customGroups: moveAccount(settings, key, group.id, saved.order.indexOf(target)) };
}

/** Merge into the latest definition, never a frame's snapshot (a delayed save may follow a rename or transfer). */
export function framePosition(settings: Readonly<Settings>, group: ResolvedGroup, position: ResolvedGroup['position']): Partial<Settings> {
  if (group.mode === 'auto') {
    const { groups } = settings;
    return { groups: { ...groups, [group.provider]: { ...groups[group.provider], position } } };
  }
  return { customGroups: settings.customGroups.map((g) => g.id === group.id ? { ...g, position } : g) };
}

/** D122 resets an Auto frame that dissolved in Auto. Mode switches keep both configurations. */
export function resetOnRemoval(settings: Readonly<Settings>, group: ResolvedGroup): boolean {
  return group.mode === 'auto' && settings.groupMode === 'auto';
}

type Size = Pick<Rect, 'width' | 'height'>;

/**
 * Windows can report an extra DIP on either axis. When the other axis changes, anchoring
 * against that rounded width or height would move the frame by another DIP every time (D121).
 * Keep the native origin so a drag always wins.
 */
export function frameBounds(current: Rect, previous: Size, wanted: Size, area: Rect, settled: boolean): Rect {
  const { width, height } = wanted;
  if (Math.abs(current.width - width) <= 1 && Math.abs(current.height - height) <= 1) return current;
  if (!settled) return { x: current.x, y: current.y, width, height };
  const logical = {
    x: current.x, y: current.y,
    width: Math.abs(current.width - previous.width) <= 1 ? previous.width : current.width,
    height: Math.abs(current.height - previous.height) <= 1 ? previous.height : current.height,
  };
  return resizedBounds(logical, area, width, height, true);
}
