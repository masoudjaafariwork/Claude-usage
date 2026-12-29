// Frame decisions shared by the Electron lifecycle and tests. Only live windows occupy slots.
import { collapsedPlan, groupPlan, movedKey } from './group-core';
import { customGroupForAccount, moveAccount, resolveGroups, type ResolvedGroup } from './group-membership';
import type { Settings } from './settings';
import type { DesktopSet } from './virtual-desktops-core';
import { freeSpot, placedBounds, resizedBounds, type Placement, type Rect } from './window-core';

interface Card {
  account: string | null;
  win: { isDestroyed(): boolean };
}

interface StackWindow {
  isDestroyed(): boolean;
  isVisible(): boolean;
  getMediaSourceId(): string;
  moveAbove(id: string): void;
}

/** A native reorder can put the translucent frame in front of unchanged cards.
 * Insert only covered cards directly above it, preserving their order and the
 * windows already in front. Never expose a hidden card or guess a missing rank. */
export function restoreCardOrder<T extends StackWindow>(
  frame: T, cards: readonly T[], fromTop: (windows: readonly T[]) => T[],
): void {
  if (frame.isDestroyed() || !frame.isVisible()) return;
  const shown = cards.filter((win) => !win.isDestroyed() && win.isVisible());
  if (!shown.length) return;
  const order = fromTop([frame, ...shown]);
  const index = order.indexOf(frame);
  if (index < 0 || index === order.length - 1) return;
  const target = frame.getMediaSourceId();
  for (const card of order.slice(index + 1)) card.moveAbove(target);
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

/** A folded frame has no live slots. Release its cards where expanding the current
 * header would put them, even if they were resized or joined while it was folded. */
export function unfoldedSlots(
  group: Extract<ResolvedGroup, { mode: 'custom' }>, sizes: readonly Size[], scale: number,
  header: Rect, area: Rect, reachable: (bounds: Rect) => boolean, anchor?: Rect,
): Rect[] {
  const plan = groupPlan(group.layout, sizes, scale, group.columns);
  const origin = frameBounds(header, collapsedPlan(scale), plan, area, true, reachable, undefined, anchor);
  return plan.slots.map((slot) => ({ ...slot, x: origin.x + slot.x, y: origin.y + slot.y }));
}

/**
 * A native move can add up to two DIPs on either axis. Correct the size at the
 * new origin without letting that enclosing rectangle shift a trailing edge (D121).
 * Keep the native origin so a drag always wins.
 */
export function frameBounds(
  current: Rect, previous: Size, wanted: Size, area: Rect, settled: boolean,
  reachable?: (bounds: Rect) => boolean, placement?: Placement, anchor?: Rect,
): Rect {
  const { width, height } = wanted;
  if (Math.abs(current.width - width) <= 1 && Math.abs(current.height - height) <= 1) return current;
  const applied = placedBounds(current, placement);
  if (applied.width === width && applied.height === height) return current;
  // A temporary clamp (for example a large grid) must not choose a new edge on shrink.
  const logical = anchor ?? {
    x: current.x, y: current.y,
    width: Math.abs(applied.width - previous.width) <= 2 ? previous.width : applied.width,
    height: Math.abs(applied.height - previous.height) <= 2 ? previous.height : applied.height,
  };
  const next = settled ? resizedBounds(logical, area, width, height, true) : { x: current.x, y: current.y, width, height };
  // An oversized frame can have a trailing edge far beyond this display. Anchoring
  // to it on shrink would strand the entire header off screen. Keep the leading edge.
  if (logical.width > area.width && width < logical.width) next.x = logical.x;
  if (logical.height > area.height && height < logical.height) next.y = logical.y;
  // A wide frame parked mostly off the left edge can lose its entire header
  // on shrink. Preserve any reachable cross-display placement (D44).
  if (reachable && !reachable(next)) return { ...freeSpot(area, next, []), width, height };
  return next;
}
