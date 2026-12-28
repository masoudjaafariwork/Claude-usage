// Window placement math without Electron, so it can be unit-tested. All values are DIPs.

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** At fractional DPI the native enclosing rectangle can read back two DIPs larger
 * at some origins. Recognize that exact result only while it remains unchanged.
 * A drag, external resize or failed placement must still use the real bounds. */
export interface Placement {
  wanted: Rect;
  actual: Rect;
  /** A header alone can be shorter than the window manager's minimum height. */
  headerOnly?: boolean;
}

export function placedBounds(current: Rect, last?: Placement): Rect {
  if (!last) return current;
  const { wanted, actual } = last;
  if (current.x !== actual.x || current.y !== actual.y || current.width !== actual.width || current.height !== actual.height ||
      actual.x !== wanted.x || actual.y !== wanted.y ||
      actual.width < wanted.width || actual.width > wanted.width + 2 ||
      actual.height < wanted.height || (!last.headerOnly && actual.height > wanted.height + 2)) return current;
  return wanted;
}

/** Saved card and frame positions use whole DIPs. Normalize negative zero as JSON does. */
export function sanitizePosition(value: unknown): { x: number; y: number } | null {
  if (!value || typeof value !== 'object') return null;
  const { x, y } = value as Record<string, unknown>;
  if (typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) return null;
  return { x: Math.round(x) || 0, y: Math.round(y) || 0 };
}

/**
 * Where the window goes when its size changes to `width` × `height`. With `keepNearestEdge` the edge
 * nearest to the display border stays put, so an overlay parked in a right/bottom corner grows and
 * shrinks away from that corner; without it the top-left corner stays put.
 *
 * `area` is the work area of the display the window is on. The result stays on it, but is never
 * pulled further in than `current` already was: an overlay the user parked across two displays
 * stays there instead of snapping to one display's edge (D44). If the window is bigger than the
 * display (large size on a small screen), its top-left part with the header stays visible.
 */
export function resizedBounds(current: Rect, area: Rect, width: number, height: number, keepNearestEdge: boolean): Rect {
  let { x, y } = current;
  if (keepNearestEdge && current.x + current.width / 2 > area.x + area.width / 2) x = current.x + current.width - width;
  if (keepNearestEdge && current.y + current.height / 2 > area.y + area.height / 2) y = current.y + current.height - height;
  const right = Math.max(area.x + area.width, current.x + current.width);
  const bottom = Math.max(area.y + area.height, current.y + current.height);
  x = Math.max(Math.min(area.x, current.x), Math.min(x, right - width));
  y = Math.max(Math.min(area.y, current.y), Math.min(y, bottom - height));
  return { x, y, width, height };
}

/** Restored or just detached cards already have a reachable origin. Their provisional
 * startup size must not pull them onto a single display on the first content report. */
export function freeBounds(current: Rect, area: Rect, size: Pick<Rect, 'width' | 'height'>, anchor: boolean): Rect {
  return anchor ? resizedBounds(current, area, size.width, size.height, true)
    : { x: current.x, y: current.y, width: size.width, height: size.height };
}

/** Gap from the display edge for a window placed in a corner. */
export const EDGE_MARGIN = 16;
/** Gap between overlay windows placed side by side. */
export const WINDOW_GAP = 8;

function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}

/** Menu removal can leave the next card in the same slot. A late size report
 * after ungrouping can also cover a neighbour. Prefer the original position. */
export function releaseBounds(area: Rect, card: Rect, others: readonly Rect[]): Rect {
  if (!others.some((other) => overlaps(card, other))) return card;
  // Two frames can fill the top row even when the rest of the display is empty.
  const rows = new Set([area.y + EDGE_MARGIN, ...others.map((r) => r.y + r.height + WINDOW_GAP)]);
  for (const y of [...rows].sort((a, b) => a - b)) {
    if (y < area.y || y + card.height > area.y + area.height) continue;
    const candidate = { ...card, ...freeSpot(area, card, others, y) };
    if (!others.some((other) => overlaps(candidate, other))) return candidate;
  }
  return card;
}

/**
 * Where a window of `size` goes on a display with work area `area` (Phase 7): its top-right corner,
 * or — when other overlay windows are in the way — the first spot to their left along the top edge
 * that none of them covers. When the top row is full, the top-right corner after all.
 */
export function freeSpot(area: Rect, size: { width: number; height: number }, others: readonly Rect[], y = area.y + EDGE_MARGIN): { x: number; y: number } {
  // Keep the left end of an oversized frame's header on the requested display.
  const corner = Math.max(area.x, area.x + area.width - size.width - EDGE_MARGIN);
  let x = corner;
  while (x >= area.x) {
    // Recovery may pass full bounds. Their old origin must never override the next candidate.
    const spot = { x, y, width: size.width, height: size.height };
    const blocking = others.filter((other) => overlaps(spot, other));
    if (blocking.length === 0) return { x, y };
    x = Math.min(...blocking.map((other) => other.x)) - WINDOW_GAP - size.width;
  }
  return { x: corner, y };
}

/**
 * Where a popup of `size` goes next to the cursor (`anchor`): below and right of it, else above /
 * left of it, always inside the work area — e.g. the desktop picker opened from the tray at the
 * bottom of the screen goes above the cursor (Phase 11).
 */
export function popupBounds(anchor: { x: number; y: number }, size: { width: number; height: number }, area: Rect): Rect {
  const { width, height } = size;
  const right = area.x + area.width;
  const bottom = area.y + area.height;
  const x = anchor.x + width <= right ? anchor.x : Math.max(area.x, Math.min(anchor.x - width, right - width));
  const y = anchor.y + height <= bottom ? anchor.y : Math.max(area.y, Math.min(anchor.y - height, bottom - height));
  return { x: Math.round(x), y: Math.round(y), width, height };
}
