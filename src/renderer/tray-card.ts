// The tray card (D108): while the cursor is on the tray icon, every overlay window's account with
// what it has used — per limit a bar, the percentage, the time left until it resets and the clock
// time of the reset. Nothing on it can be clicked; a list taller than main's limit (its screen's work
// area, capped) scrolls. Sandboxed page: DOM built with textContent only, styles from the
// stylesheets (the limits as CSS variables, through CSSOM).
import { formatAgo, formatClock, resetCountdown } from '../shared/format';
import type { TrayCardAccount, TrayCardApi, TrayCardLimits, TrayCardMeter, TrayCardState } from '../shared/types';
import { PRODUCTS, productMark } from './marks';

declare global {
  interface Window {
    trayCard: TrayCardApi;
  }
}

const api = window.trayCard;
const root = document.getElementById('app') as HTMLElement;

type Child = Node | string | null | undefined | false;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string | null, ...children: Child[]) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  for (const child of children) if (child !== null && child !== undefined && child !== false) el.append(child);
  return el;
}

/** The product's mark in a round badge, as before the e-mail on the card (D97); an empty ring without an account. */
function badge(account: TrayCardAccount): HTMLElement {
  if (account.name === null) return h('span', 'avatar tc-empty');
  const el = h('span', `avatar product-badge badge-${account.provider}`, productMark(account.provider, 'badge-mark'));
  el.setAttribute('role', 'img');
  el.setAttribute('aria-label', PRODUCTS[account.provider].name);
  return el;
}

/** A limit: label, bar, percentage, then when it resets — time left and clock time (or a detail). */
function meterCells(meter: TrayCardMeter, now: Date, stale: boolean): HTMLElement[] {
  const fade = stale ? ' tc-stale' : '';
  const percent = Math.round(meter.percent);
  const fill = h('div', 'bar-fill');
  fill.style.width = `${Math.min(100, Math.max(0, meter.percent))}%`;
  const cells = [
    h('div', `tc-label${fade}`, meter.label),
    h('div', `bar sev-${meter.severity}${fade}`, fill),
    h('div', `tc-pct sev-${meter.severity}${fade}`, `${percent}%`),
  ];
  if (meter.detail !== null) return [...cells, h('div', `tc-detail${fade}`, meter.detail)];
  const at = meter.resetsAt ? Date.parse(meter.resetsAt) : NaN;
  const left = resetCountdown(meter.resetsAt, now);
  const clock = Number.isNaN(at) || at <= now.getTime() ? '' : formatClock(new Date(at), now);
  return [...cells, h('div', `tc-left${percent >= 100 && clock ? ' full' : ''}${fade}`, left), h('div', `tc-clock${fade}`, clock)];
}

function accountRows(account: TrayCardAccount, now: Date): HTMLElement[] {
  const name = h('span', account.name === null ? 'tc-name none' : 'tc-name', account.name ?? 'No account');
  const rows: HTMLElement[] = [h('div', 'tc-account', badge(account), name, account.plan ? h('span', 'tc-plan', account.plan) : null)];
  if (account.status) {
    const since = account.staleSince ? ` · updated ${formatAgo(new Date(account.staleSince), now)}` : '';
    rows.push(h('div', `tc-status ${account.tone}`, `${account.status}${since}`));
  }
  const stale = account.staleSince !== null;
  for (const meter of account.meters) rows.push(...meterCells(meter, now, stale));
  return rows;
}

/** The accounts' scrolling box, kept to carry its scroll position over a re-render. */
let scroller: HTMLElement | null = null;

function render(state: TrayCardState, limits: TrayCardLimits): void {
  const style = document.documentElement.style;
  style.setProperty('--tc-max-width', `${limits.maxWidth}px`);
  style.setProperty('--tc-max-height', `${limits.maxHeight}px`);
  const now = new Date();
  const grid = h('div', 'tc-grid');
  for (const account of state.accounts) grid.append(...accountRows(account, now));
  // New numbers arrive while the list may be scrolled: it stays where the user scrolled it.
  const scrolled = scroller?.scrollTop ?? 0;
  scroller = h('div', 'tc-scroll', grid);
  const card = h('div', 'tray-card', scroller, state.updateReady ? h('div', 'tc-update', 'An update is ready — open the menu to install it') : null);
  root.replaceChildren(card);
  scroller.scrollTop = scrolled;
}

let reported = { width: 0, height: 0 };
function fit(): void {
  const { width, height } = root.getBoundingClientRect();
  if (width === reported.width && height === reported.height) return;
  reported = { width, height };
  api.resize(width, height);
}
new ResizeObserver(fit).observe(root);

// A card that went away starts from the top when it comes back (main keeps the hidden window a while).
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && scroller) scroller.scrollTop = 0;
});

api.onState((state, limits) => {
  render(state, limits);
  fit();
});
