// Main supplies live windows in definition order. All geometry is in screen DIPs.
import { dropIndex, insertionIndex } from './group-core';
import { reorderGroup } from './group-lifecycle';
import { cardTarget, validAction } from './group-management';
import { moveAccount, type ResolvedGroup } from './group-membership';
import { presentation } from './group-presentation';
import type { Settings } from './settings';
import type { Rect } from './window-core';

export interface DropFrame {
  group: ResolvedGroup;
  bounds: Rect;
  slots: readonly Rect[]; // relative to bounds
  eligible: boolean;
  activation: number;
}

export function validBounds(r: Rect): boolean {
  return r.width > 0 && r.height > 0 && [r.x, r.y, r.x + r.width, r.y + r.height].every(Number.isFinite);
}

/** A visible locked frame or folded header is not open desktop space. */
export function containsCard(bounds: Rect, card: Rect): boolean {
  const x = card.x + card.width / 2;
  const y = card.y + card.height / 2;
  return validBounds(bounds) && x >= bounds.x && x < bounds.x + bounds.width && y >= bounds.y && y < bounds.y + bounds.height;
}

/** The source competes like any other frame. A tie keeps the first saved definition. */
export function destination<T extends DropFrame>(
  frames: readonly T[], card: Rect, topmost?: (matches: T[]) => T | undefined,
): T | undefined {
  if (!validBounds(card)) return;
  const matches = frames.filter(({ group, bounds, eligible }) =>
    eligible && group.mode === 'custom' && group.members.length && containsCard(bounds, card));
  if (matches.length < 2) return matches[0];
  return topmost?.(matches) ?? matches.reduce((a, b) => b.activation > a.activation ? b : a);
}

/** One patch against current settings. A missing target means open space only after revalidation. */
export function dropPatch(
  settings: Readonly<Settings>, key: string, source: string | null, target: DropFrame | undefined, card: Rect,
): Partial<Settings> | undefined {
  if (settings.locked || !validBounds(card) || settings.groupMode === 'free') return;
  if (settings.groupMode === 'custom') {
    if (cardTarget(settings, key)?.source !== source) return;
    for (const id of [source, target?.group.id]) {
      if (!id) continue;
      const saved = settings.customGroups.find((g) => g.id === id);
      if (!saved || !presentation(settings, saved).draggable) return;
    }
  }
  if (!target) {
    if (!source || settings.groupMode !== 'custom') return;
    const position = { x: card.x, y: card.y };
    return {
      customGroups: moveAccount(settings, key, null),
      windows: settings.windows.map((w) => w.account === key ? { ...w, position } : w),
    };
  }
  const { group, bounds, slots } = target;
  if (!target.eligible || group.mode !== settings.groupMode || !validBounds(bounds) ||
      !slots.length || slots.length !== group.members.length || !slots.every(validBounds)) return;
  const relative = { ...card, x: card.x - bounds.x, y: card.y - bounds.y };
  if (group.id === source) {
    const from = group.members.indexOf(key);
    if (from < 0) return;
    const to = dropIndex(group.layout, slots, from, relative);
    if (to !== from) return reorderGroup(settings, group, from, to);
    return;
  }
  if (!validAction(settings, { kind: 'move', card: { account: key, source }, destination: group.id })) return;
  const saved = settings.customGroups.find((g) => g.id === group.id)!;
  // Insert immediately before the next visible key, or after the whole list (including closed keys).
  const at = insertionIndex(group.layout, slots, relative);
  const index = at === slots.length ? saved.order.length : saved.order.indexOf(group.members[at]!);
  if (index < 0) return;
  return { customGroups: moveAccount(settings, key, group.id, index) };
}
