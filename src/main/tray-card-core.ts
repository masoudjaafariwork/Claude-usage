// The tray card's content and place (D108), without Electron so it can be unit-tested: one tray icon
// for the whole app, and while the cursor is on it a small card next to it lists every overlay
// window's account with what it has used. Linux has no hover events for tray icons; there the same
// content goes into the icon's tooltip as text.
import { formatClock, resetCountdown } from '../shared/format';
import type { AppState, TrayCardAccount, TrayCardLimits, TrayCardMeter, TrayCardState } from '../shared/types';
import { containsPoint, type Point } from './hover';
import type { Rect } from './window-core';

/** One overlay window: its state and the name its account goes by (e-mail or folder; null: none yet). */
export interface TrayCardInput {
  state: AppState;
  name: string | null;
}

/** Fresh numbers, or ones still loading, aren't drawn faded. */
const isStale = (state: AppState) => state.status.kind !== 'ok' && state.status.kind !== 'loading';

/** The status line of an account: what keeps its numbers from being fresh, in a few words. */
export function cardStatus(state: AppState): { status: string | null; tone: TrayCardAccount['tone'] } {
  const { status, provider, claudeCode, codex } = state;
  if (state.noAccount) return { status: 'Not signed in — sign in from the menu', tone: 'info' };
  if (claudeCode.signingIn || codex.signingIn) return { status: 'Signing in…', tone: 'info' };
  switch (status.kind) {
    case 'ok':
      return { status: null, tone: 'info' };
    case 'loading':
      return { status: 'Loading…', tone: 'info' };
    case 'token-expired':
      if (claudeCode.renewing) return { status: 'Renewing sign-in…', tone: 'info' };
      // The renewal couldn't reach Anthropic: the network's problem, not the sign-in's (D111).
      return claudeCode.unreachable ? { status: 'Offline', tone: 'warning' } : { status: 'Sign-in expired', tone: 'warning' };
    case 'no-credentials':
      return { status: 'Not signed in', tone: 'warning' };
    case 'desktop-unavailable':
      // A ChatGPT window's local fallback is Codex's session logs, not Claude Desktop (Phase 12).
      return { status: provider === 'codex' ? 'No recent Codex logs' : 'No recent Claude Desktop data', tone: 'warning' };
    case 'rate-limited':
      return { status: 'Rate limited — trying again later', tone: 'warning' };
    case 'network-error':
      return { status: 'Offline', tone: 'warning' };
    case 'error':
      return { status: 'Couldn’t update — see the log', tone: 'error' };
  }
}

/** The card's content: a block per overlay window (in window order, the main window first). */
export function trayCardState(windows: readonly TrayCardInput[], updateReady: boolean): TrayCardState {
  return {
    updateReady,
    accounts: windows.map(({ state, name }): TrayCardAccount => {
      const snapshot = state.noAccount ? null : state.snapshot;
      const stale = snapshot !== null && isStale(state);
      const meters: TrayCardMeter[] = (snapshot?.meters ?? []).map((meter) => ({
        id: meter.id,
        label: meter.label,
        percent: meter.percent,
        severity: meter.severity,
        resetsAt: meter.resetsAt,
        detail: null,
      }));
      const spend = snapshot?.spend;
      if (spend?.enabled) {
        const detail = spend.used && spend.limit ? `${spend.used} of ${spend.limit}` : spend.used;
        meters.push({ id: 'spend', label: 'Extra usage', percent: spend.percent, severity: spend.severity, resetsAt: null, detail });
      }
      return {
        provider: state.provider,
        name: state.noAccount ? null : name,
        plan: snapshot?.plan ?? null,
        meters,
        ...cardStatus(state),
        staleSince: stale ? snapshot.fetchedAt : null,
      };
    }),
  };
}

/**
 * When a limit resets, both ways (the owner asked for the time of every limit): the time left and the
 * clock time — "in 2h 17m · 14:32", "in 4d 17h · Mon 19:29"; "reset" once it has passed (until fresh
 * numbers arrive); null without a reset time.
 */
export function resetText(resetsAt: string | null, now: Date): string | null {
  const at = resetsAt ? Date.parse(resetsAt) : NaN;
  if (Number.isNaN(at)) return null;
  const left = resetCountdown(resetsAt, now);
  return at <= now.getTime() ? left : `${left} · ${formatClock(new Date(at), now)}`;
}

/** Linux (no hover events): the card as the tray icon's tooltip, a line per account and per limit. */
export function trayTooltip(card: TrayCardState, now: Date): string {
  const lines = ['Claude Usage'];
  for (const account of card.accounts) {
    const product = account.provider === 'codex' ? 'ChatGPT' : 'Claude';
    const head = [`${product} · ${account.name ?? 'no account'}`, account.plan].filter(Boolean).join(' — ');
    lines.push(account.status ? `${head} (${account.status.toLowerCase()})` : head);
    for (const meter of account.meters) {
      const reset = resetText(meter.resetsAt, now);
      const when = meter.detail ?? (reset ? `resets ${reset}` : null);
      lines.push(`  ${meter.label}: ${Math.round(meter.percent)}%${when ? ` · ${when}` : ''}`);
    }
  }
  if (card.updateReady) lines.push('Update ready — see the menu');
  return lines.join('\n');
}

/** Gap between the card and the taskbar / menu bar, and the screen's edges. */
export const CARD_GAP = 8;

/** The card's tallest (CSS pixels): about five accounts; more scroll inside it. */
export const TRAY_CARD_MAX_HEIGHT = 480;
/** Its widest (CSS pixels): long e-mails end in "…" beyond it. */
export const TRAY_CARD_MAX_WIDTH = 520;

/**
 * How big the card may get on the display whose work area is `area` (DIPs), in CSS pixels at the
 * Size setting's `zoom`: the caps above, but never more than the area less a gap on each side — so on
 * a small screen (or at a large Size) the card stays on it whole and scrolls instead (the owner's ask).
 */
export function trayCardLimits(area: Rect, zoom: number): TrayCardLimits {
  const fit = (room: number, cap: number) => Math.max(1, Math.min(cap, Math.floor((room - 2 * CARD_GAP) / zoom)));
  return { maxWidth: fit(area.width, TRAY_CARD_MAX_WIDTH), maxHeight: fit(area.height, TRAY_CARD_MAX_HEIGHT) };
}

/**
 * Whether an open card stays with the cursor at `point` (all DIPs): on the icon, on the card or on the
 * way between them, so the cursor can go from the icon onto the card and scroll it. The way is the
 * card grown by the gap (and a little more), plus a strip as wide as the icon from it to the card (as
 * high as the icon beside a side taskbar) — not the rest of the taskbar, whose other icons the cursor
 * may be heading for. Elsewhere, the card goes.
 */
export function cardHolds(point: Point, icon: Rect, card: Rect): boolean {
  const m = CARD_GAP + 2;
  const grown = { x: card.x - m, y: card.y - m, width: card.width + 2 * m, height: card.height + 2 * m };
  const span = (a: number, aSize: number, b: number, bSize: number) => {
    const start = Math.min(a, b);
    return { start, size: Math.max(a + aSize, b + bSize) - start };
  };
  const aboveOrBelow = card.y + card.height <= icon.y || icon.y + icon.height <= card.y;
  let bridge: Rect;
  if (aboveOrBelow) {
    const { start, size } = span(icon.y, icon.height, card.y, card.height);
    bridge = { x: icon.x, y: start, width: icon.width, height: size };
  } else {
    const { start, size } = span(icon.x, icon.width, card.x, card.width);
    bridge = { x: start, y: icon.y, width: size, height: icon.height };
  }
  return containsPoint(icon, point) || containsPoint(grown, point) || containsPoint(bridge, point);
}

/**
 * Where the card of `size` goes next to the tray icon (`icon`, DIPs; Windows / macOS report its
 * bounds). `area` is the work area of the icon's display: the taskbar or menu bar lies outside it,
 * so the side the icon is on says where there is room — above a bottom taskbar, below a top one or
 * the macOS menu bar, beside a left or right one — centred on the icon and kept inside the area.
 * An icon inside the work area (Windows' overflow flyout, an auto-hiding taskbar) gets the card above
 * it, or below when there is no room above. Without the icon's bounds, `icon` is the cursor (0 × 0).
 */
export function trayCardBounds(icon: Rect, size: { width: number; height: number }, area: Rect): Rect {
  const { width, height } = size;
  const right = area.x + area.width;
  const bottom = area.y + area.height;
  const cx = icon.x + icon.width / 2;
  const cy = icon.y + icon.height / 2;
  const clampX = (x: number) => Math.max(area.x + CARD_GAP, Math.min(x, right - CARD_GAP - width));
  const clampY = (y: number) => Math.max(area.y + CARD_GAP, Math.min(y, bottom - CARD_GAP - height));
  let x: number;
  let y: number;
  if (cy >= bottom) {
    x = clampX(cx - width / 2);
    y = clampY(bottom - CARD_GAP - height);
  } else if (cy <= area.y) {
    x = clampX(cx - width / 2);
    y = clampY(area.y + CARD_GAP);
  } else if (cx >= right) {
    x = clampX(right - CARD_GAP - width);
    y = clampY(cy - height / 2);
  } else if (cx <= area.x) {
    x = clampX(area.x + CARD_GAP);
    y = clampY(cy - height / 2);
  } else {
    x = clampX(cx - width / 2);
    const above = icon.y - CARD_GAP - height;
    y = clampY(above >= area.y + CARD_GAP ? above : icon.y + icon.height + CARD_GAP);
  }
  // A card taller (wider) than the area keeps its top (left) part on screen.
  return { x: Math.round(Math.max(area.x, x)), y: Math.round(Math.max(area.y, y)), width, height };
}
