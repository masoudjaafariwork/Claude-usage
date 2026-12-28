// Auto and Custom share frame metrics and fitted card geometry. Only Custom supports grids.
import type { CustomGroupLayout, GroupLayout, Provider } from '../shared/types';
import { MAX_FOLDERS } from './claude-accounts';
import { MAX_CODEX_HOMES } from './codex-accounts';
import { sanitizePosition, type Rect } from './window-core';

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
export const DEFAULT_GRID_COLUMNS = 2;
export const MAX_GRID_COLUMNS = MAX_FOLDERS + MAX_CODEX_HOMES;

/** Reject fractional or out-of-range preferences instead of rounding an ambiguous choice. */
export function validColumns(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= MAX_GRID_COLUMNS;
}

/** An Auto group is two windows or more (D122). Custom groups can have a single window. */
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

/** Provider layouts stay linear. Custom definitions opt into Grid separately. */
export function sanitizeFrame(g: Record<string, unknown>): Pick<GroupSettings, 'layout' | 'position'> {
  return {
    layout: GROUP_LAYOUTS.find((layout) => layout === g.layout) ?? 'vertical',
    position: sanitizePosition(g.position),
  };
}

/**
 * A missing or unreadable entry is the default — on, stacked: only `on: false` turns a group off. (A
 * settings file without groups is from a version before them; a `null` is what the unreleased build
 * of 2026-12-22 wrote for "not grouped", when that was the default.)
 */
function sanitizeGroup(v: unknown): GroupSettings {
  const g = (typeof v === 'object' && v !== null ? v : {}) as Record<string, unknown>;
  const order = Array.isArray(g.order) ? g.order.filter((key): key is string => typeof key === 'string' && key.length > 0 && key.length <= 1100) : [];
  return {
    on: g.on !== false,
    ...sanitizeFrame(g),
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

/** A folded Custom frame has no occupied slots, regardless of layout or card size. */
export function collapsedPlan(scale: number): GroupPlan {
  return { width: Math.round(328 * scale), height: Math.round(40 * scale), slots: [] };
}

export interface GroupPlan {
  /** The frame's size (DIPs). */
  width: number;
  height: number;
  /** Where each window goes, relative to the frame's top-left corner, in the order given. */
  slots: Rect[];
}

/**
 * Packs fitted windows (DIPs, in open member order) below the header. Only the frame
 * metrics need scaling here. The saved column preference is independent of occupancy.
 */
export function groupPlan(
  layout: CustomGroupLayout, sizes: ReadonlyArray<{ width: number; height: number }>, scale: number,
  columns = DEFAULT_GRID_COLUMNS,
): GroupPlan {
  const header = Math.round(GROUP_METRICS.header * scale);
  const padding = Math.round(GROUP_METRICS.padding * scale);
  const gap = Math.round(GROUP_METRICS.gap * scale);
  const minWidth = Math.round(GROUP_METRICS.minWidth * scale);
  if (layout === 'grid' && sizes.length) {
    const count = Math.min(sizes.length, validColumns(columns) ? columns : DEFAULT_GRID_COLUMNS);
    const widths: number[] = [];
    const heights: number[] = [];
    sizes.forEach(({ width, height }, i) => {
      const col = i % count;
      const row = Math.floor(i / count);
      widths[col] = Math.max(widths[col] ?? 0, width);
      heights[row] = Math.max(heights[row] ?? 0, height);
    });
    // Each track starts after the widest/tallest occupant of the preceding track.
    function axis(lengths: number[], start: number) {
      let end = start - gap;
      const origins = lengths.map((length) => {
        const origin = end + gap;
        end = origin + length;
        return origin;
      });
      return { origins, extent: end + padding };
    }
    const cols = axis(widths, padding);
    const rows = axis(heights, header);
    return {
      width: Math.max(minWidth, cols.extent),
      height: rows.extent,
      slots: sizes.map(({ width, height }, i) => ({
        x: cols.origins[i % count]!, y: rows.origins[Math.floor(i / count)]!, width, height,
      })),
    };
  }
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
  return layout === 'vertical'
    ? { width: Math.max(minWidth, across + 2 * padding), height: (some ? y - gap : header) + padding, slots }
    : { width: Math.max(minWidth, (some ? x - gap : padding) + padding), height: header + across + padding, slots };
}

/**
 * Where a window dropped at `dropped` goes in the group's order: the user dragged the window at index
 * `from` out of its slot. Linear layouts compare centres along the packing direction.
 * Grid uses the original occupied cells, including the dragged member, in screen DIPs.
 */
export function dropIndex(layout: CustomGroupLayout, slots: readonly Rect[], from: number, dropped: Rect): number {
  if (layout === 'grid' && slots.length) {
    // The full cell belongs to its slot. Split gaps halfway (ties go left/up) and
    // extend edge cells through padding and beyond the frame. Origins occur in order.
    const { index } = gridCell(slots, dropped);
    // The unoccupied tail of a partial row appends to the visible order.
    return Math.min(slots.length - 1, index);
  }
  return insertionIndex(layout, slots.filter((_, i) => i !== from), dropped);
}

function gridCell(slots: readonly Rect[], dropped: Rect) {
  function track(axis: 'x' | 'y', size: 'width' | 'height') {
    const ends = new Map<number, number>();
    for (const slot of slots) {
      const start = slot[axis];
      ends.set(start, Math.max(ends.get(start) ?? start, start + slot[size]));
    }
    const at = dropped[axis] + dropped[size] / 2;
    let index = 0;
    let previous: number | undefined;
    for (const [start, end] of ends) {
      if (previous !== undefined && at > (previous + start) / 2) index++;
      previous = end;
    }
    const [start, end] = [...ends][index]!;
    return { index, count: ends.size, after: at > (start + end) / 2 };
  }
  const col = track('x', 'width');
  const row = track('y', 'height');
  return { index: row.index * col.count + col.index, after: col.count === 1 ? row.after : col.after };
}

/** Incoming cards have N + 1 choices. Compare against the tracks before the new card resizes them. */
export function insertionIndex(layout: CustomGroupLayout, slots: readonly Rect[], dropped: Rect): number {
  if (!slots.length) return 0;
  if (layout !== 'grid') {
    const vertical = layout === 'vertical';
    const centre = (r: Rect) => vertical ? r.y + r.height / 2 : r.x + r.width / 2;
    const at = centre(dropped);
    return slots.filter((slot) => centre(slot) < at).length;
  }
  const { index, after } = gridCell(slots, dropped);
  return Math.min(slots.length, index + Number(after));
}
