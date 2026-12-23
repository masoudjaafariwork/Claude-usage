// Groups (Phase 14): every overlay window of one company — all Claude accounts, or all ChatGPT
// accounts — packed into one frame, stacked or side by side at fixed gaps. The frame is a window of its
// own behind the cards (groups.ts); this module is the math and the settings, without Electron.
import type { GroupLayout, Provider } from '../shared/types';
import type { Rect } from './window-core';

/** One company's group: whether its windows are packed, how, where the frame is, and the order of its windows. */
export interface GroupSettings {
  /** Packed into one frame — the default (D122); false = every window is placed freely, on its own. */
  on: boolean;
  /** How they are packed; kept while the group is off, for the next time it is turned on. */
  layout: GroupLayout;
  /** The frame's top-left corner in screen DIPs; null = around its first window, where that one is. */
  position: { x: number; y: number } | null;
  /** Account keys in the order they are packed; windows it doesn't name come last. */
  order: string[];
}

/** Every company's group. */
export type GroupsSettings = Record<Provider, GroupSettings>;

export const GROUP_PROVIDERS: readonly Provider[] = ['claude', 'codex'];
export const GROUP_LAYOUTS: readonly GroupLayout[] = ['vertical', 'horizontal'];
/** A group is two windows or more: one window alone gets no frame and is placed freely (D122). */
export const GROUP_MIN_WINDOWS = 2;

/** Every company's windows packed as `layout`, or — null — placed freely. */
export function groupsOf(layout: GroupLayout | null): GroupsSettings {
  const group = (): GroupSettings => ({ on: layout !== null, layout: layout ?? 'vertical', position: null, order: [] });
  return { claude: group(), codex: group() };
}

/** What a new installation starts with, and an update from a version without groups: grouped, stacked (D122). */
export const defaultGroups = (): GroupsSettings => groupsOf('vertical');

/**
 * The frame around the cards, in CSS pixels (× the Size setting = DIPs): the header strip with the
 * company's name, the padding around the cards and the gap between them. group.css draws the header
 * and the corner radius to match.
 */
export const GROUP_METRICS = { header: 28, padding: 8, gap: 8, minWidth: 150 } as const;

const isFiniteNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * A missing or unreadable entry is the default — on, stacked: only `on: false` turns a group off. (A
 * settings file without groups is from a version before them; a `null` is what the unreleased build
 * of 2026-12-22 wrote for "not grouped", when that was the default.)
 */
function sanitizeGroup(v: unknown): GroupSettings {
  const g = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const pos = (typeof g.position === 'object' ? g.position : null) as Record<string, unknown> | null;
  const order = Array.isArray(g.order) ? g.order.filter((key): key is string => typeof key === 'string' && key.length > 0 && key.length <= 1100) : [];
  return {
    on: g.on !== false,
    layout: GROUP_LAYOUTS.find((layout) => layout === g.layout) ?? 'vertical',
    position: pos && isFiniteNumber(pos.x) && isFiniteNumber(pos.y) ? { x: Math.round(pos.x), y: Math.round(pos.y) } : null,
    order: [...new Set(order)].slice(0, 50),
  };
}

export function sanitizeGroups(v: unknown): GroupsSettings {
  const r = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  return { claude: sanitizeGroup(r.claude), codex: sanitizeGroup(r.codex) };
}

/** `keys` in the group's order; the ones `order` doesn't name keep their own order, at the end. */
export function orderedKeys(keys: readonly string[], order: readonly string[]): string[] {
  const rank = (key: string) => {
    const index = order.indexOf(key);
    return index < 0 ? order.length + keys.indexOf(key) : index;
  };
  return [...keys].sort((a, b) => rank(a) - rank(b));
}

/** `keys` with the one at `from` moved to position `to`. */
export function movedKey(keys: readonly string[], from: number, to: number): string[] {
  const next = [...keys];
  const [key] = next.splice(from, 1);
  if (key === undefined) return next;
  next.splice(Math.max(0, Math.min(next.length, to)), 0, key);
  return next;
}

export interface GroupPlan {
  /** The frame's size (DIPs). */
  width: number;
  height: number;
  /** Where each window goes, relative to the frame's top-left corner, in the order given. */
  slots: Rect[];
}

/**
 * Packs windows of `sizes` (DIPs, in the group's order) into a frame: one under another
 * ('vertical') or side by side ('horizontal'), below the header, `gap` apart, `padding` from the
 * frame's edge. `scale` is the Size setting.
 */
export function groupPlan(layout: GroupLayout, sizes: ReadonlyArray<{ width: number; height: number }>, scale: number): GroupPlan {
  const header = Math.round(GROUP_METRICS.header * scale);
  const padding = Math.round(GROUP_METRICS.padding * scale);
  const gap = Math.round(GROUP_METRICS.gap * scale);
  const slots: Rect[] = [];
  let x = padding;
  let y = header;
  let across = 0;
  for (const { width, height } of sizes) {
    slots.push({ x, y, width, height });
    if (layout === 'vertical') {
      y += height + gap;
      across = Math.max(across, width);
    } else {
      x += width + gap;
      across = Math.max(across, height);
    }
  }
  const some = sizes.length > 0;
  const minWidth = Math.round(GROUP_METRICS.minWidth * scale);
  return layout === 'vertical'
    ? { width: Math.max(minWidth, across + 2 * padding), height: (some ? y - gap : header) + padding, slots }
    : { width: Math.max(minWidth, (some ? x - gap : padding) + padding), height: header + across + padding, slots };
}

/**
 * Where a window dropped at `dropped` goes in the group's order: the user dragged the window at index
 * `from` out of its slot, and its centre along the packing direction decides between which of the
 * others it lands — however far outside the frame it was dropped, it stays in the group.
 */
export function dropIndex(layout: GroupLayout, slots: readonly Rect[], from: number, dropped: Rect): number {
  const centre = (r: Rect) => (layout === 'vertical' ? r.y + r.height / 2 : r.x + r.width / 2);
  const at = centre(dropped);
  return slots.filter((slot, i) => i !== from && centre(slot) < at).length;
}
