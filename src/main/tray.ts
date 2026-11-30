// System tray / menu bar icons: one per overlay window, i.e. per account (D102) — a live progress
// ring of that account's most constrained limit, a tooltip with its limits, and that window's menu.
import { Tray, nativeImage, type Menu, type NativeImage } from 'electron';
import type { AppState, LimitMeter, Severity, StatusKind } from '../shared/types';
import { CODEX_BRAND_RGB, ringPng } from './tray-icon';
import { SOURCE_LABELS } from './usage-service';

const TOOLTIP_MAX = 127; // Windows truncates longer tooltips.

function mostConstrained(meters: LimitMeter[]): LimitMeter | null {
  return meters.reduce<LimitMeter | null>((top, m) => (top === null || m.percent > top.percent ? m : top), null);
}

const isStale = (state: AppState) => state.status.kind !== 'ok' && state.status.kind !== 'loading';

/** Status words for a tooltip line (the banners' long texts don't fit in 127 characters). */
const SHORT_STATUS: Partial<Record<StatusKind, string>> = {
  loading: 'loading…',
  'no-credentials': 'not signed in',
  'token-expired': 'sign-in expired',
  'desktop-unavailable': 'no Desktop data',
  'rate-limited': 'rate limited',
  'network-error': 'offline',
  error: 'error',
};

/** A status for the tooltip; Claude Code renewing the sign-in in the background (Phase 8) says so. */
function statusText(state: AppState): string | undefined {
  if (state.status.kind === 'token-expired' && state.claudeCode.renewing) return 'renewing sign-in…';
  // A ChatGPT window's local fallback is Codex's session logs, not Claude Desktop (Phase 12).
  if (state.provider === 'codex' && state.status.kind === 'desktop-unavailable') return 'no Codex logs';
  return SHORT_STATUS[state.status.kind];
}

/** One overlay window's account (Phase 7): its state and a short name for it (e-mail or folder). */
export interface TrayAccount {
  state: AppState;
  who: string;
}

/**
 * The tray icon of one overlay window (D102): with four Claude accounts and a ChatGPT one open, the
 * tray has five rings, each with its own account's numbers, tooltip and menu.
 */
export class TrayController {
  private readonly tray: Tray;
  private iconKey = '';

  /**
   * @param onClick a left click (Windows, Linux): show or hide this icon's window.
   * @param onHover the cursor is on the icon (Windows, macOS), e.g. to rebuild the menu with fresh
   *   data before a right-click opens it (the virtual desktops, Phase 10); at most once a second.
   */
  constructor(onClick: () => void, onHover: () => void) {
    this.tray = new Tray(this.icon(null, 'normal', false, false, false));
    this.tray.setToolTip('Claude Usage');
    // On macOS any click opens the context menu; elsewhere a left click toggles the overlay.
    if (process.platform !== 'darwin') this.tray.on('click', onClick);
    let lastHover = 0;
    this.tray.on('mouse-move', () => {
      if (Date.now() - lastHover < 1000) return;
      lastHover = Date.now();
      onHover();
    });
  }

  /** The ring shows the account's most constrained limit; `badge`: an update is ready (D56). */
  update({ state, who }: TrayAccount, badge: boolean, menu: Menu): void {
    const top = state.snapshot ? mostConstrained(state.snapshot.meters) : null;
    const stale = isStale(state);
    const chatgpt = state.provider === 'codex';
    const key = `${top?.percent ?? 'none'}|${top?.severity ?? ''}|${stale}|${badge}|${chatgpt}`;
    if (key !== this.iconKey) {
      this.iconKey = key;
      this.tray.setImage(this.icon(top?.percent ?? null, top?.severity ?? 'normal', stale, badge, chatgpt));
    }
    if (process.platform === 'darwin') this.tray.setTitle(top ? `${Math.round(top.percent)}%` : '');
    this.tray.setToolTip(tooltip(state, who));
    this.tray.setContextMenu(menu);
  }

  destroy(): void {
    this.tray.destroy();
  }

  /** The ring; a ChatGPT account's has a periwinkle dot in the middle, `badge` a coral one in the corner (D56). */
  private icon(percent: number | null, severity: Severity, dim: boolean, badge: boolean, chatgpt: boolean): NativeImage {
    const image = nativeImage.createEmpty();
    for (const scaleFactor of [1, 2]) {
      const size = 16 * scaleFactor;
      const buffer = ringPng(size, { percent, severity, dim, badge, ...(chatgpt ? { mark: CODEX_BRAND_RGB } : {}) });
      image.addRepresentation({ scaleFactor, width: size, height: size, buffer });
    }
    return image;
  }
}

/** Whose numbers they are first (several icons look alike), then every limit, the status and the source. */
function tooltip(state: AppState, who: string): string {
  const lines = [`Claude Usage — ${who}`]; // a ChatGPT account's `who` says "ChatGPT · …"
  for (const meter of state.snapshot?.meters ?? []) lines.push(`${meter.label}: ${Math.round(meter.percent)}%`);
  const status = state.status.kind !== 'ok' ? statusText(state) : undefined;
  if (status) lines.push(status);
  if (state.snapshot) lines.push(`via ${SOURCE_LABELS[state.snapshot.source]}`);
  return fit(lines);
}

/** Windows cuts tooltips at 127 characters. */
function fit(lines: readonly string[]): string {
  const text = lines.join('\n');
  return text.length > TOOLTIP_MAX ? `${text.slice(0, TOOLTIP_MAX - 1)}…` : text;
}
