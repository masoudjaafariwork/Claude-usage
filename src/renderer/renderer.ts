// Renders the overlay from AppState pushed by the main process.
// The DOM is rebuilt on every state change (it is tiny); bar and ring animations continue from the
// previously rendered values, so updates glide instead of jumping.
import type { AppState, BreakdownRow, CreditsInfo, LimitMeter, OverlayApi, SourceId, SpendInfo, StatusKind, UsageSnapshot } from '../shared/types';
import {
  claudeCodeAction,
  codexAction,
  compactMeters,
  formatAgo,
  formatApprox,
  formatClock,
  formatDuration,
  resetCountdown,
  shortenEmail,
  type ClaudeCodeAction,
  type CodexAction,
} from '../shared/format';
import { PRODUCTS, productMark } from './marks';

declare global {
  interface Window {
    overlay: OverlayApi;
  }
}

const api = window.overlay;
const root = document.getElementById('app') as HTMLElement;
const TICK_MS = 30_000;
/** Categorical colors for the "this week by app" split. */
const SPLIT_COLORS = ['#d97757', '#8e9bff', '#5cc8e0', '#d9b77e', '#c38fd9'];
const SOURCE_NAMES: Record<SourceId, string> = {
  'claude-code': 'Claude Code',
  'claude-desktop': 'Claude Desktop',
  codex: 'Codex',
  'codex-logs': 'Codex’s logs',
};
/** Sources that record samples now and then: the footer says when ("as of 14:02"), not "updated". */
const SAMPLED: ReadonlySet<SourceId> = new Set(['claude-desktop', 'codex-logs']);

let state: AppState | null = null;
/** Last rendered percentage per meter id — the starting point of the next animation. */
const lastPercent = new Map<string, number>();
let pendingAnimations: Array<() => void> = [];

// ---- DOM helpers --------------------------------------------------------------------------------

type Child = Node | string | null | undefined | false;

function h<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string | null, ...children: Child[]) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  for (const child of children) if (child !== null && child !== undefined && child !== false) el.append(child);
  return el;
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function s(tag: string, attrs: Record<string, string | number>, ...children: SVGElement[]): SVGElement {
  const el = document.createElementNS(SVG_NS, tag) as SVGElement;
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, String(value));
  el.append(...children);
  return el;
}

const ICON_PATHS = {
  refresh: ['M13.5 8a5.5 5.5 0 1 1-1.61-3.89', 'M13.5 2.5v3h-3'],
  collapse: ['M3 3l3.5 3.5', 'M6.5 3.5v3h-3', 'M13 13l-3.5-3.5', 'M9.5 12.5v-3h3'],
  expand: ['M6.5 6.5L3 3', 'M3 6V3h3', 'M9.5 9.5L13 13', 'M13 10v3h-3'],
  menu: ['M3.5 8h.01', 'M8 8h.01', 'M12.5 8h.01'],
  alert: ['M8 2.5 14 13H2z', 'M8 6.5v2.75', 'M8 11.25h.01'],
  clock: ['M8 2.5a5.5 5.5 0 1 0 0 11 5.5 5.5 0 0 0 0-11z', 'M8 5v3l2 1.5'],
  offline: ['M2.5 2.5l11 11', 'M5.4 5.6A4.5 4.5 0 0 0 3 9.5 3 3 0 0 0 6 12.5h6', 'M7.6 4.1A4.5 4.5 0 0 1 12.5 8a2.6 2.6 0 0 1 1 3.3'],
  key: ['M10 2.5a3.5 3.5 0 1 1-2.9 5.4L2.5 12.5v1h2v-1.5H6V10.5h1.5l.4-.4', 'M10.5 5.5h.01'],
  lock: ['M4.5 7.25h7a1 1 0 0 1 1 1v4.25a1 1 0 0 1-1 1h-7a1 1 0 0 1-1-1V8.25a1 1 0 0 1 1-1z', 'M5.75 7.25V5.5a2.25 2.25 0 0 1 4.5 0v1.75'],
  user: ['M8 8.25a2.75 2.75 0 1 0 0-5.5 2.75 2.75 0 0 0 0 5.5z', 'M3 13.5c.6-2.3 2.6-3.5 5-3.5s4.4 1.2 5 3.5'],
  close: ['M4.5 4.5l7 7', 'M11.5 4.5l-7 7'],
  /** A banked reset (ChatGPT): a circular arrow around a spark. */
  banked: ['M13.25 8A5.25 5.25 0 1 1 11.7 4.3', 'M13.25 2.75v2.5h-2.5', 'M8 5.75v4.5', 'M5.75 8h4.5'],
  coin: ['M8 2.75a5.25 5.25 0 1 0 0 10.5 5.25 5.25 0 0 0 0-10.5z', 'M9.75 6.25c-.3-.6-.95-1-1.75-1-1 0-1.75.55-1.75 1.35 0 1.85 3.5.95 3.5 2.8 0 .8-.75 1.35-1.75 1.35-.8 0-1.45-.4-1.75-1', 'M8 4.25v1', 'M8 10.75v1'],
} as const;

type IconName = keyof typeof ICON_PATHS;

function icon(name: IconName): SVGElement {
  const width = name === 'menu' ? 2.6 : 1.6;
  return s(
    'svg',
    { viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': width, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' },
    ...ICON_PATHS[name].map((d) => s('path', { d })),
  );
}

function logo(): SVGElement {
  const svg = s(
    'svg',
    { viewBox: '0 0 16 16', fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'aria-hidden': 'true' },
    s('circle', { cx: 8, cy: 8, r: 6, 'stroke-opacity': 0.28 }),
    s('path', { d: 'M8 2a6 6 0 1 1-6 6' }),
  );
  svg.classList.add('logo');
  return svg;
}

function button(name: IconName, label: string, onClick: (btn: HTMLButtonElement) => void): HTMLButtonElement {
  const btn = h('button', 'icon-btn', icon(name));
  btn.type = 'button';
  btn.title = label;
  btn.setAttribute('aria-label', label);
  btn.addEventListener('click', () => onClick(btn));
  return btn;
}

// ---- Data helpers -------------------------------------------------------------------------------

const clampPct = (p: number) => Math.min(100, Math.max(0, p));
const pct = (p: number) => `${Math.round(p)}`;

function isStale(st: AppState): boolean {
  return st.snapshot !== null && st.status.kind !== 'ok' && st.status.kind !== 'loading';
}

function hasReset(meter: LimitMeter, now: Date): boolean {
  return meter.resetsAt !== null && Date.parse(meter.resetsAt) <= now.getTime();
}

/** Two lines describing when a limit resets. Claude Desktop's history has no reset times. */
function resetLines(meter: LimitMeter, now: Date, stale: boolean, fromDesktop: boolean, chatgpt = false): { main: string; sub: string } {
  if (fromDesktop) return { main: 'Reset time unknown', sub: 'Claude Desktop doesn’t record it' };
  if (!meter.resetsAt) {
    if (meter.group !== 'session') return { main: 'No reset scheduled', sub: '' };
    return chatgpt ? { main: 'No window running', sub: 'Starts with your next task' } : { main: 'No active session', sub: 'Starts with your next message' };
  }
  const at = new Date(meter.resetsAt);
  if (at.getTime() <= now.getTime()) {
    return { main: 'Window has reset', sub: stale ? 'Waiting for fresh data' : 'Refreshing…' };
  }
  const inText = `Resets in ${formatDuration(at.getTime() - now.getTime())}`;
  if (meter.percent >= 100) return { main: 'Limit reached', sub: `${inText} · ${formatClock(at, now)}` };
  return { main: inText, sub: `at ${formatClock(at, now)}` };
}

// ---- Components ---------------------------------------------------------------------------------

function ring(meter: LimitMeter, size: number, stroke: number): SVGElement {
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  const center = size / 2;
  const from = clampPct(lastPercent.get(meter.id) ?? 0);
  const to = clampPct(meter.percent);

  const progress = s('circle', { class: 'progress', cx: center, cy: center, r, 'stroke-width': stroke });
  progress.style.stroke = `url(#grad-${meter.severity})`;
  progress.style.strokeDasharray = String(circumference);
  progress.style.strokeDashoffset = String(circumference * (1 - from / 100));
  if (to <= 0) progress.style.visibility = 'hidden';
  pendingAnimations.push(() => {
    progress.style.strokeDashoffset = String(circumference * (1 - to / 100));
  });

  return s('svg', { viewBox: `0 0 ${size} ${size}` }, s('circle', { class: 'track', cx: center, cy: center, r, 'stroke-width': stroke }), progress);
}

function bar(meter: { id: string; percent: number }): HTMLElement {
  const fill = h('div', 'bar-fill');
  fill.style.width = `${clampPct(lastPercent.get(meter.id) ?? 0)}%`;
  pendingAnimations.push(() => {
    fill.style.width = `${clampPct(meter.percent)}%`;
  });
  return h('div', 'bar', fill);
}

/** Shown instead of the buttons while locked: clicks go through the overlay, so buttons would be useless. */
function lockBadge(st: AppState): HTMLElement {
  const badge = updateDot(st, h('span', 'lock-badge', icon('lock')));
  const unlock = st.view.unlockShortcut ? `the tray icon or ${st.view.unlockShortcut}` : 'the tray icon';
  badge.title = `Locked: clicks go through the overlay. Unlock from ${unlock}.${st.updateReady ? ' An update is ready (tray menu).' : ''}`;
  return badge;
}

/**
 * A coral dot on the way to the menu while an update waits there (D56): the ⋯ button, the compact
 * pill's expand button (the pill has no ⋯) and the lock badge. The menu item has the same dot.
 */
function updateDot<T extends HTMLElement>(st: AppState, el: T, label?: string): T {
  if (!st.updateReady) return el;
  el.classList.add('has-dot');
  if (label) {
    el.title = label;
    el.setAttribute('aria-label', label);
  }
  return el;
}

/** "At this pace: limit in ~1h 20m" when the forecast says 100 % comes before the reset. */
function paceLine(st: AppState, meter: LimitMeter, now: Date, className: string): HTMLElement | null {
  const at = st.forecast[meter.id];
  const ms = at ? Date.parse(at) - now.getTime() : NaN;
  if (!(ms > 0) || isStale(st)) return null;
  return h('div', className, 'At this pace: limit in ', h('b', null, formatApprox(ms)));
}

/**
 * Whose usage is shown, from the snapshot (so stale data keeps the account it belongs to); before
 * any data, the account picked in the menu.
 */
interface AccountView {
  /** E-mail (shortened to fit) or display name; null when Claude Desktop's account isn't known. */
  main: string | null;
  /** A team org's name. */
  org: string | null;
  tooltip: string;
}

function accountView(st: AppState, maxEmail: number): AccountView | null {
  const snap = st.snapshot;
  if (!st.view.showAccount) return null;
  // Codex's log records name no account; they only count for the one Codex last reported (Phase 12).
  const account = snap ? (snap.account ?? (snap.source === 'codex-logs' ? st.selectedAccount : null)) : st.selectedAccount;
  if (!account) {
    // Desktop's own sign-in is never read (D26), so a sample of another org has no known account.
    if (snap?.source !== 'claude-desktop') return null;
    return { main: null, org: null, tooltip: 'Claude Desktop’s account: its sign-in isn’t read, so it isn’t known here' };
  }
  return {
    main: account.email ? shortenEmail(account.email, maxEmail) : account.name,
    org: account.organization,
    tooltip: [`${PRODUCTS[st.provider].name} account`, account.name, account.email, account.organization].filter(Boolean).join(' · '),
  };
}

/**
 * Whose product the account is — Claude's or ChatGPT's mark in a round badge, where the initials
 * used to be (D97): a Claude window and a ChatGPT window of the same e-mail differ at a glance.
 */
function productBadge(st: AppState): HTMLElement {
  const badge = h('span', `avatar product-badge badge-${st.provider}`, productMark(st.provider, 'badge-mark'));
  badge.setAttribute('role', 'img');
  badge.setAttribute('aria-label', PRODUCTS[st.provider].name);
  return badge;
}

/** Expanded card: a line under the title (plus a team org's name below it), the product's badge under the logo. */
function accountRow(st: AppState): HTMLElement | null {
  const view = accountView(st, 42);
  if (!view) return null;
  const row = h(
    'div',
    'account',
    productBadge(st),
    h(
      'div',
      'account-text',
      h('div', 'account-main', view.main ?? 'Claude Desktop’s account'),
      view.org ? h('div', 'account-org', view.org) : null,
    ),
  );
  row.title = view.tooltip;
  return row;
}

/** Compact pill: just the e-mail, small, on a line under the rings (nothing when it isn't known). */
function compactAccountLine(st: AppState): HTMLElement | null {
  const view = accountView(st, 30);
  if (!view?.main) return null;
  // The product's mark in front of the e-mail: next to a Claude pill of the same e-mail a ChatGPT pill
  // would look alike (Phase 12, D97).
  const line = h('div', 'compact-account', productMark(st.provider, 'line-mark'), view.main);
  line.title = view.tooltip;
  return line;
}

/** Closes this account's window; only while another window is open (Phase 7). */
function closeButton(st: AppState): HTMLButtonElement | null {
  return st.canClose ? button('close', 'Close this window', () => api.closeWindow()) : null;
}

/** Refresh button; spins while a fetch runs (and briefly after a click, even if the fetch is throttled). */
function refreshButton(st: AppState): HTMLButtonElement {
  const refresh = button('refresh', 'Refresh now', (btn) => {
    api.refresh();
    btn.classList.add('spinning');
    setTimeout(() => {
      if (!state?.refreshing) btn.classList.remove('spinning');
    }, 1200);
  });
  if (st.refreshing) refresh.classList.add('spinning');
  return refresh;
}

/** The card's title: Claude's, or ChatGPT's for a ChatGPT window (Phase 12), with what it counts as a tooltip. */
function title(st: AppState): HTMLElement {
  if (st.provider !== 'codex') return h('span', 'title', 'Claude Usage');
  const el = h('span', 'title', 'ChatGPT Usage');
  el.title = 'Your ChatGPT plan’s Codex limits — shared by Codex, ChatGPT Work, ChatGPT for Excel and Workspace Agents. The same numbers as chatgpt.com/codex/settings/usage.';
  return el;
}

function header(st: AppState): HTMLElement {
  return h(
    'header',
    'head',
    h('div', 'brand', logo(), title(st), st.snapshot?.plan ? h('span', 'plan', st.snapshot.plan) : null),
    st.view.locked
      ? lockBadge(st)
      : h(
          'div',
          'actions',
          refreshButton(st),
          button('collapse', 'Compact view', () => api.setCompact(true)),
          updateDot(st, button('menu', 'Menu', () => api.showMenu()), 'Menu — an update is ready'),
          closeButton(st),
        ),
  );
}

function hero(st: AppState, meter: LimitMeter, now: Date, stale: boolean, fromDesktop: boolean): HTMLElement {
  const { main, sub } = resetLines(meter, now, stale, fromDesktop, st.provider === 'codex');
  const ringBox = h('div', 'ring', ring(meter, 76, 8), h('div', 'ring-value', h('span', 'num', pct(meter.percent), h('small', null, '%'))));
  return h(
    'section',
    `hero sev-${meter.severity}${hasReset(meter, now) ? ' is-reset' : ''}`,
    ringBox,
    h(
      'div',
      'hero-text',
      h('div', 'eyebrow', meter.label),
      h('div', 'hero-main', main),
      sub ? h('div', 'hero-sub', sub) : null,
      paceLine(st, meter, now, 'pace hero-pace'),
    ),
  );
}

function meterRow(st: AppState, meter: LimitMeter, now: Date, stale: boolean, fromDesktop: boolean): HTMLElement {
  const { main, sub } = resetLines(meter, now, stale, fromDesktop, st.provider === 'codex');
  const line = fromDesktop ? main : [main, sub.replace(/^at /, '')].filter(Boolean).join(' · ');
  return h(
    'div',
    `meter sev-${meter.severity}${hasReset(meter, now) ? ' is-reset' : ''}`,
    h('div', 'meter-row', h('span', 'meter-label', meter.label), h('span', 'meter-value', `${pct(meter.percent)}%`)),
    bar(meter),
    h('div', 'meter-sub', line),
    paceLine(st, meter, now, 'pace meter-pace'),
  );
}

function breakdown(rows: BreakdownRow[]): HTMLElement {
  const total = rows.reduce((sum, row) => sum + row.percent, 0) || 1;
  const color = (i: number) => SPLIT_COLORS[i % SPLIT_COLORS.length]!;
  const stack = h(
    'div',
    'stack',
    ...rows.map((row, i) => {
      const segment = h('span');
      segment.style.flex = String(row.percent / total);
      segment.style.background = color(i);
      return segment;
    }),
  );
  const legend = h(
    'div',
    'legend',
    ...rows.map((row, i) => {
      const swatch = h('i');
      swatch.style.background = color(i);
      return h('span', 'legend-item', swatch, row.label, h('b', null, `${pct(row.percent)}%`));
    }),
  );
  return h('section', 'section breakdown', h('div', 'eyebrow', 'This week, by app'), stack, legend);
}

function spendRow(spend: SpendInfo): HTMLElement {
  const amounts = spend.used && spend.limit ? `${spend.used} / ${spend.limit}` : null;
  return h(
    'section',
    `section meters sev-${spend.severity}`,
    h(
      'div',
      'meter-row',
      h('span', 'meter-label', 'Extra usage'),
      h('span', 'meter-value', amounts ? h('span', 'of', amounts) : null, `${pct(spend.percent)}%`),
    ),
    bar({ id: 'spend', percent: spend.percent }),
  );
}

/** "1,240" from Codex's balance string; null when it isn't a number. */
function creditsAmount(credits: CreditsInfo): string | null {
  const value = Number(credits.balance);
  return credits.balance !== null && Number.isFinite(value) ? value.toLocaleString('en-US', { maximumFractionDigits: 2 }) : null;
}

/**
 * ChatGPT extras (Phase 12) under the limits: a workspace notice when included usage stopped for
 * a workspace reason, the credits left, and banked resets — a full reset of the 5-hour and weekly
 * limits that the user can redeem in ChatGPT (the overlay never redeems one).
 */
function chatgptExtras(snap: UsageSnapshot): HTMLElement | null {
  const lines: HTMLElement[] = [];
  const line = (name: IconName, className: string, text: Child, tooltip: string) => {
    const el = h('div', `extra ${className}`, icon(name), h('span', null, text));
    el.title = tooltip;
    lines.push(el);
  };
  if (snap.notice) line('alert', 'extra-notice', snap.notice, 'Included usage stopped for your workspace. Its owner can add credits or raise the limit.');
  if (snap.credits) {
    const amount = creditsAmount(snap.credits);
    const text = snap.credits.unlimited ? 'Unlimited credits' : amount !== null ? h('span', null, h('b', null, amount), ' credits left') : 'Credits available';
    line('coin', 'extra-credits', text, 'ChatGPT credits keep Codex going once the plan’s limits are reached.');
  }
  const banked = snap.bankedResets ?? 0;
  if (banked > 0) {
    const atLimit = snap.meters.some((m) => m.percent >= 100);
    line(
      'banked',
      `extra-banked${atLimit ? ' ready' : ''}`,
      h('span', null, h('b', null, String(banked)), ` banked reset${banked === 1 ? '' : 's'}`, atLimit ? ' — use one in ChatGPT' : ''),
      'A banked reset refreshes your 5-hour and weekly limits at once. Use it in ChatGPT → Settings → Usage (chatgpt.com/codex/settings/usage). Claude Usage never uses one for you.',
    );
  }
  return lines.length > 0 ? h('section', 'section extras', ...lines) : null;
}

interface BannerSpec {
  tone: 'warn' | 'crit';
  icon: IconName;
  title: string;
  body: Child[];
  action?: { label: string; run: () => void };
  /** ChatGPT is there too (D101): a line and a second button, in ChatGPT's colour, that shows it in this window. */
  chatGpt?: { note: string; label: string; run: () => void };
}

/**
 * Everything runs the user's own Claude Code: it renews its own sign-in when it starts (D34), and
 * signs in through the browser (Phase 8). The overlay never touches the token (D3, D28).
 */
const ACTIONS: Record<ClaudeCodeAction, { label: string; run: () => void }> = {
  open: { label: 'Open Claude Code', run: () => api.openClaudeCode() },
  'sign-in': { label: 'Sign in', run: () => api.signIn() },
  install: { label: 'Install Claude Code', run: () => api.installClaudeCode() },
};
const OPEN_CLAUDE_CODE = ACTIONS.open;
const SIGNING_IN = 'Finish signing in through your browser — the overlay picks it up by itself.';

function retryText(st: AppState, now: Date): string {
  const next = st.status.nextAttemptAt ? Date.parse(st.status.nextAttemptAt) : NaN;
  return Number.isNaN(next) ? 'Retrying automatically.' : `Retrying in ${formatDuration(Math.max(0, next - now.getTime()))}.`;
}

/** ChatGPT through the user's own Codex (Phase 12): its sign-in, or where to get it. */
const CODEX_ACTIONS: Record<CodexAction, { label: string; run: () => void }> = {
  'sign-in': { label: 'Sign in', run: () => api.signIn() },
  get: { label: 'Get Codex', run: () => api.getCodex() },
};
const CODEX_SIGNING_IN = 'Finish signing in to ChatGPT in your browser — Codex keeps the sign-in, the overlay picks it up by itself.';

/** The banners of a ChatGPT window. */
function codexBannerSpec(st: AppState, now: Date): BannerSpec | null {
  const next = codexAction(st.status, st.codex);
  const action = next ? CODEX_ACTIONS[next] : undefined;
  const key = (title: string, body: string): BannerSpec => ({ tone: 'warn', icon: 'key', title, body: [st.codex.signingIn ? CODEX_SIGNING_IN : body], action });
  const specs: Partial<Record<StatusKind, () => BannerSpec>> = {
    'no-credentials': () => {
      if (!st.codex.installed) {
        return key('Codex isn’t installed', 'Claude Usage reads your ChatGPT limits through Codex, OpenAI’s coding agent. Get it, then sign in with ChatGPT.');
      }
      if (st.status.reason === 'api-key') return key('Codex uses an API key', 'Plan limits come with a ChatGPT sign-in. Sign in with your ChatGPT account through your browser.');
      return key(
        st.addedAccount ? 'This ChatGPT account isn’t signed in' : 'Not signed in to ChatGPT',
        'Sign in with your ChatGPT account through your browser — Codex keeps the sign-in.',
      );
    },
    'token-expired': () => key('Sign in again', 'Codex’s ChatGPT sign-in has ended and couldn’t be renewed. Sign in again through your browser.'),
    'desktop-unavailable': () => ({
      tone: 'warn',
      icon: 'clock',
      title: 'No recent limits in Codex’s logs',
      body: [st.status.message ?? 'Codex records your limits while you use it.'],
    }),
    'rate-limited': () => ({ tone: 'warn', icon: 'clock', title: 'ChatGPT is rate-limiting', body: [retryText(st, now)] }),
    'network-error': () => ({ tone: 'warn', icon: 'offline', title: 'Can’t reach OpenAI', body: [`Check your connection or VPN. ${retryText(st, now)}`] }),
    error: () => ({ tone: 'crit', icon: 'alert', title: 'Something went wrong', body: [st.status.message ?? retryText(st, now)] }),
  };
  return specs[st.status.kind]?.() ?? null;
}

/**
 * A Claude card with nothing to show (no Claude Code, not signed in) offers ChatGPT while no window
 * shows it (D101), so someone with ChatGPT and Codex finds it without the menu.
 */
function withChatGpt(spec: BannerSpec | null, st: AppState): BannerSpec | null {
  const offer = st.chatGpt;
  if (!spec || !offer || st.addedAccount || st.claudeCode.signingIn) return spec;
  const notSetUp = st.status.kind === 'no-credentials' || (st.status.kind === 'token-expired' && claudeCodeAction(st.status, st.claudeCode) === 'install');
  if (!notSetUp) return spec;
  return {
    ...spec,
    chatGpt: {
      note: offer.signedIn ? 'ChatGPT is signed in through Codex on this computer.' : 'Using ChatGPT? Claude Usage shows its Codex limits too.',
      label: 'Show ChatGPT usage',
      run: () => api.showChatGpt(),
    },
  };
}

function bannerSpec(st: AppState, now: Date): BannerSpec | null {
  return st.provider === 'codex' ? codexBannerSpec(st, now) : withChatGpt(claudeBannerSpec(st, now), st);
}

function claudeBannerSpec(st: AppState, now: Date): BannerSpec | null {
  // Claude Desktop only helps the account it is signed in to; an added folder's, as a rule, not (D51).
  const desktopHint = st.sourceMode === 'auto' && !st.addedAccount;
  const { claudeCode } = st;
  const next = claudeCodeAction(st.status, claudeCode);
  const action = next ? ACTIONS[next] : undefined;
  const signIn = (text: string): BannerSpec => ({ tone: 'warn', icon: 'key', title: text, body: [], action });
  // The sign-in itself is over (renewal can't help, or Claude Code signed the account out).
  const signInAgain = (): BannerSpec => ({
    ...signIn('Sign in again'),
    body: [claudeCode.signingIn ? SIGNING_IN : 'Claude Code’s sign-in for this account has ended and can’t be renewed. Sign in again through your browser.'],
  });
  const specs: Partial<Record<StatusKind, () => BannerSpec>> = {
    'token-expired': () => {
      if (claudeCode.renewing) {
        return { tone: 'warn', icon: 'key', title: 'Renewing sign-in…', body: ['Claude Code is renewing its sign-in in the background — no need to open it.'] };
      }
      if (next === 'install') {
        // Claude Code's folder (and an old sign-in in it) outlives Claude Code itself (D72).
        return {
          ...signIn('Claude Code isn’t installed'),
          body: [`An old Claude Code sign-in is here, but not Claude Code itself. Install it, then sign in through your browser${desktopHint ? ', or open the Claude desktop app' : ''}.`],
        };
      }
      if (next !== 'open') return signInAgain();
      return {
        tone: 'warn',
        icon: 'key',
        title: 'Claude Code sign-in expired',
        body: [
          desktopHint
            ? 'Open Claude Code to renew it, or keep the Claude desktop app open. The overlay recovers on its own.'
            : 'Open Claude Code to renew it — the overlay recovers on its own.',
        ],
        action: OPEN_CLAUDE_CODE,
      };
    },
    'no-credentials': () => {
      const desktop = desktopHint ? ', or open the Claude desktop app' : '';
      if (st.status.reason === 'free-plan') {
        return { ...signIn('No Claude Code on this plan'), body: [`Claude Code needs a Pro, Max, Team or Enterprise plan. Sign in with such an account${desktop}.`] };
      }
      if (st.status.reason === 'sign-in-ended' && claudeCode.installed) return signInAgain();
      if (!claudeCode.installed) {
        return {
          ...signIn('Claude Code isn’t installed'),
          body: [`Claude Usage reads your limits through Claude Code. Install it, then sign in through your browser${desktop}.`],
        };
      }
      const body = st.addedAccount
        ? 'This account’s folder has no sign-in yet. Sign in with Claude Code through your browser.'
        : `Sign in with Claude Code through your browser${desktop}. The overlay picks it up by itself.`;
      return { ...signIn(st.addedAccount ? 'Not signed in to Claude Code' : 'Not signed in'), body: [claudeCode.signingIn ? SIGNING_IN : body] };
    },
    'desktop-unavailable': () => ({
      tone: 'warn',
      icon: 'clock',
      title: 'No recent data from Claude Desktop',
      body: [st.status.message ?? 'Open the Claude desktop app: it records usage about every 15 minutes while you use it.'],
    }),
    'rate-limited': () => ({ tone: 'warn', icon: 'clock', title: 'Usage API is rate-limiting', body: [retryText(st, now)] }),
    'network-error': () => ({
      tone: 'warn',
      icon: 'offline',
      title: 'Can’t reach Anthropic',
      body: [`Check your connection or VPN. ${retryText(st, now)}`],
    }),
    error: () => ({ tone: 'crit', icon: 'alert', title: 'Something went wrong', body: [st.status.message ?? retryText(st, now)] }),
  };
  return specs[st.status.kind]?.() ?? null;
}

function banner(st: AppState, now: Date): HTMLElement | null {
  const spec = bannerSpec(st, now);
  if (!spec) return null;
  const button = (label: string, run: () => void, extra = '') => {
    const el = h('button', `banner-action${extra}`, label);
    el.type = 'button';
    el.addEventListener('click', run);
    return el;
  };
  const buttons: HTMLButtonElement[] = [];
  if (spec.action) buttons.push(button(spec.action.label, spec.action.run));
  // ChatGPT's button wears ChatGPT's accent (the .provider-codex colours, D101).
  if (spec.chatGpt) buttons.push(button(spec.chatGpt.label, spec.chatGpt.run, ' provider-codex'));
  return h(
    'div',
    `banner ${spec.tone}`,
    icon(spec.icon),
    h(
      'div',
      null,
      h('div', 'banner-title', spec.title),
      h('div', 'banner-body', ...spec.body),
      spec.chatGpt ? h('div', 'banner-body banner-note', spec.chatGpt.note) : null,
      buttons.length > 0 ? h('div', 'banner-actions', ...buttons) : null,
    ),
  );
}

function dotClass(st: AppState): string {
  const busy = st.refreshing ? ' busy' : '';
  if (st.status.kind === 'error' || (!st.snapshot && st.status.kind !== 'loading' && st.status.kind !== 'ok')) return `dot error${busy}`;
  if (isStale(st)) return `dot stale${busy}`;
  return `dot${busy}`;
}

function footerText(st: AppState, now: Date): string {
  const snap = st.snapshot;
  if (!snap) return st.refreshing || st.status.kind === 'loading' ? 'Loading…' : 'No data yet';
  const fetchedAt = new Date(snap.fetchedAt);
  if (st.refreshing) return `Updating… · last ${formatAgo(fetchedAt, now)}`;
  const via = `via ${SOURCE_NAMES[snap.source]}`;
  if (isStale(st)) return `Last updated ${formatAgo(fetchedAt, now)} · ${via}`;
  // Desktop samples are up to ~20 min old by design, Codex's log records as old as the last turn: say when, not just "updated".
  if (SAMPLED.has(snap.source)) return `${via} · as of ${formatClock(fetchedAt, now)}`;
  return `Updated ${formatAgo(fetchedAt, now)} · ${via}`;
}

function skeleton(): HTMLElement {
  const line = (width: string) => {
    const el = h('div', 'skel line');
    el.style.width = width;
    return el;
  };
  return h('section', 'skeleton', h('div', 'skel circle'), h('div', 'skel-lines', line('45%'), line('80%'), line('60%')));
}

// ---- Views --------------------------------------------------------------------------------------

/** The card's class: stale data, and the provider's accent (ChatGPT windows, Phase 12). */
function cardClass(st: AppState, extra = ''): string {
  return `card${extra}${isStale(st) ? ' stale' : ''}${st.provider === 'codex' ? ' provider-codex' : ''}`;
}

function expandedView(st: AppState, now: Date): HTMLElement {
  const stale = isStale(st);
  const card = h('div', cardClass(st), header(st), accountRow(st));
  const snap = st.snapshot;
  if (snap) {
    const fromDesktop = snap.source === 'claude-desktop';
    const session = snap.meters.find((m) => m.group === 'session');
    const others = snap.meters.filter((m) => m !== session);
    if (session) card.append(hero(st, session, now, stale, fromDesktop));
    if (others.length > 0) card.append(h('section', 'section meters', ...others.map((m) => meterRow(st, m, now, stale, fromDesktop))));
    if (snap.breakdown.length > 0) card.append(breakdown(snap.breakdown));
    if (snap.spend?.enabled) card.append(spendRow(snap.spend));
    const extras = chatgptExtras(snap);
    if (extras) card.append(extras);
  } else if (st.status.kind === 'loading') {
    card.append(skeleton());
  }
  const statusBanner = banner(st, now);
  if (statusBanner) card.append(statusBanner);
  card.append(h('footer', 'foot', h('span', dotClass(st)), footerText(st, now)));
  return card;
}

function compactStatusText(st: AppState): string {
  if (st.provider === 'codex') {
    const codexTexts: Partial<Record<StatusKind, string>> = {
      loading: 'Loading…',
      'no-credentials': !st.codex.installed ? 'No Codex' : st.codex.signingIn ? 'Signing in…' : 'Not signed in',
      'token-expired': 'Sign in again',
      'desktop-unavailable': 'No Codex logs',
      'rate-limited': 'Rate limited',
      'network-error': 'Offline',
      error: 'Error',
    };
    return codexTexts[st.status.kind] ?? '';
  }
  const next = claudeCodeAction(st.status, st.claudeCode);
  const texts: Partial<Record<StatusKind, string>> = {
    loading: 'Loading…',
    'no-credentials': !st.claudeCode.installed ? 'No Claude Code' : st.status.reason === 'sign-in-ended' ? 'Sign in again' : 'Not signed in',
    'token-expired': st.claudeCode.renewing
      ? 'Renewing sign-in…'
      : next === 'install'
        ? 'No Claude Code'
        : next === 'open'
          ? 'Sign-in expired'
          : 'Sign in again',
    'desktop-unavailable': 'No Desktop data',
    'rate-limited': 'Rate limited',
    'network-error': 'Offline',
    error: 'Error',
  };
  return texts[st.status.kind] ?? '';
}

/**
 * The time left until a limit resets, small, under its label (D99) — so the pill answers "when can I
 * go on?" without expanding. In the severity's text colour once the limit is reached.
 */
function chipReset(meter: LimitMeter, now: Date): HTMLElement {
  return h('div', `chip-reset${meter.percent >= 100 ? ' at-limit' : ''}`, resetCountdown(meter.resetsAt, now));
}

function compactView(st: AppState, now: Date): HTMLElement {
  const row = h('div', 'compact-row');
  const items = st.snapshot ? compactMeters(st.snapshot.meters, st.view.compactHidden) : [];
  // Claude Desktop's samples have no reset times: then no line at all rather than a row of dashes.
  const resets = items.some(({ meter }) => meter.resetsAt !== null);
  if (items.length > 0) {
    items.forEach(({ meter, label }, i) => {
      if (i > 0) row.append(h('span', 'vsep'));
      row.append(
        h(
          'div',
          `chip sev-${meter.severity}`,
          h('div', 'ring', ring(meter, 26, 4)),
          h(
            'div',
            null,
            h('div', 'chip-value', pct(meter.percent), h('small', null, '%')),
            h('div', 'chip-label', label),
            resets ? chipReset(meter, now) : null,
          ),
        ),
      );
    });
  } else {
    row.append(logo(), h('span', 'compact-msg', compactStatusText(st)));
  }
  row.append(
    h(
      'div',
      'tail',
      h('span', dotClass(st)),
      st.view.locked
        ? lockBadge(st)
        : h(
            'div',
            'actions',
            refreshButton(st),
            updateDot(st, button('expand', 'Expand', () => api.setCompact(false)), 'Expand — an update is ready (menu)'),
            closeButton(st),
          ),
    ),
  );
  const account = compactAccountLine(st);
  const card = h('div', cardClass(st, ` compact${account ? ' with-account' : ''}`), row, account);
  card.title = st.status.message ?? '';
  return card;
}

// ---- Render loop --------------------------------------------------------------------------------

function render(): void {
  if (!state) return;
  const now = new Date();
  pendingAnimations = [];
  const card = state.view.compact ? compactView(state, now) : expandedView(state, now);
  // On #app, which outlives the card, so the fade to a new value (or on hover) isn't cut off.
  root.style.setProperty('--opacity', String(state.view.opacity));
  if (!root.classList.contains('fades')) requestAnimationFrame(() => root.classList.add('fades'));
  root.replaceChildren(card);
  fitWindow();

  for (const meter of state.snapshot?.meters ?? []) lastPercent.set(meter.id, meter.percent);
  if (state.snapshot?.spend) lastPercent.set('spend', state.snapshot.spend.percent);

  // Two frames: the first commits the start values, the second starts the transitions.
  const animations = pendingAnimations;
  requestAnimationFrame(() => requestAnimationFrame(() => animations.forEach((run) => run())));
}

// ---- Window size --------------------------------------------------------------------------------

let reportedSize = { width: 0, height: 0 };

/**
 * Reports the card's exact (fractional) size; main rounds it up once, after the zoom factor, to
 * whole DIPs. So the window can be a pixel or two bigger than the card, and the card is stretched
 * over that sliver to touch every window edge — and so the screen edge (D42). A bigger difference
 * means the window hasn't caught up with a new size yet; then the card keeps its own size.
 */
function fitWindow(): void {
  const card = root.firstElementChild as HTMLElement | null;
  if (!card) return;
  card.style.minWidth = card.style.minHeight = '';
  const { width, height } = root.getBoundingClientRect();
  if (width !== reportedSize.width || height !== reportedSize.height) {
    reportedSize = { width, height };
    api.resize(width, height);
  }
  if (innerWidth - width < 3) card.style.minWidth = '100vw';
  if (innerHeight - height < 3) card.style.minHeight = '100vh';
}

// Besides after every render: when the window has been resized (also by a Size change), and as a
// safety net whenever the content changes size between renders.
window.addEventListener('resize', fitWindow);
new ResizeObserver(fitWindow).observe(root);

window.addEventListener('contextmenu', (event) => {
  event.preventDefault();
  api.showMenu();
});

api.onState((next) => {
  state = next;
  render();
});

// Fully opaque while the cursor is over a see-through overlay; main tracks the cursor (D57).
api.onHover((hovered) => root.classList.toggle('hovered', hovered));

// Main compares this with the window: a hidden page in a shown window means Chromium stopped
// drawing the overlay (D60).
document.addEventListener('visibilitychange', () => api.pageVisibility(document.hidden));
api.pageVisibility(document.hidden);

void api.getState().then((initial) => {
  if (initial && !state) {
    state = initial;
    render();
  }
});

// Keep countdowns and "updated … ago" current between data updates.
setInterval(render, TICK_MS);
