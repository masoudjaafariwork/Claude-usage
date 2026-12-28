// Fake data sources for development: `npm run start:mock` or `electron . --mock=<scenario>`.
// Lets you design and screenshot every UI state without touching the real APIs. The scenarios use
// the real source classes with fake I/O, so Auto-mode fallback behaves exactly as in the app.
import type { ClaudeSourceMode, CodexSourceMode, SourceId, UsageSnapshot } from '../shared/types';
import { codexKey } from './codex-accounts';
import type { CodexRead } from './codex-app-server';
import { CodexLogsSource, CodexSource } from './codex-source';
import { CredentialsNotFoundError, accountInfo, type ClaudeCodeAccount, type ClaudeCredentials } from './credentials';
import { DesktopSource, desktopSnapshot } from './desktop-source';
import { DEFAULT_GRID_COLUMNS } from './group-core';
import type { CustomGroup } from './group-membership';
import { DEFAULT_PRESENTATION } from './group-presentation';
import type { HistoryPoint } from './pace';
import { UsageHttpError } from './usage-errors';
import { parseUsage } from './usage-parse';
import { ClaudeCodeSource, type UsageSource } from './usage-source';

export const MOCK_SCENARIOS = [
  'normal',
  'warning',
  'critical',
  'expired',
  'no-credentials',
  'rate-limited',
  'offline',
  'loading',
  'via-desktop',
  'desktop-unavailable',
  'forecast',
  'locked',
  'other-account',
  'update-ready',
  'several-accounts',
  'first-run',
  'renewing',
  'renew-offline',
  'sign-in-again',
  'leftover-sign-in',
  'chatgpt',
  'claude-and-chatgpt',
  'chatgpt-sign-in',
  'chatgpt-no-codex',
  'chatgpt-logs',
  'many-accounts',
  'custom-controls',
  'custom-folded',
  'custom-groups',
  'custom-drag',
  'custom-drag-transfer',
  'custom-drag-joined',
  'custom-drag-detached',
  'custom-grid',
  'custom-grid-3',
  'custom-grid-four',
  'custom-grid-single',
] as const;
export type MockScenario = (typeof MOCK_SCENARIOS)[number];

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;
const MOCK_ORG = '00000000-0000-4000-8000-000000000001';
/** The account in Claude Code's `.claude.json` (personal org: its name isn't shown). */
const MOCK_ACCOUNT: ClaudeCodeAccount = { email: 'ada@example.com', name: 'Ada Lovelace', orgName: "ada@example.com's Organization", orgUuid: MOCK_ORG };
/** A long e-mail in a team org, to check the layout (used by the `critical` scenario). */
const MOCK_TEAM_ACCOUNT: ClaudeCodeAccount = {
  email: 'ada.lovelace@analytical-engines.example',
  name: 'Ada Lovelace',
  orgName: 'Analytical Engines Ltd',
  orgUuid: '00000000-0000-4000-8000-000000000002',
};
/** The main window's account: a config folder the app's *Add account (sign in)* made (D104). */
const MOCK_MAIN = { dir: 'C:\\Users\\ada\\.claude-account-1', account: MOCK_ACCOUNT };
/** A second account in its own config folder (Phase 6, `other-account` scenario). */
const MOCK_FOLDER = { dir: 'D:\\Work\\claude-config', account: { ...MOCK_TEAM_ACCOUNT, email: 'ada@analytical-engines.example' } };
/** A ChatGPT account in a Codex folder of its own (Phase 12): the same person's ChatGPT Pro sign-in. */
const MOCK_CHATGPT = {
  dir: codexKey('C:\\Users\\ada\\.codex-account-1'),
  account: { email: 'ada@example.com', name: null, orgName: null, orgUuid: null } satisfies ClaudeCodeAccount,
};

/** Three more Claude accounts for `many-accounts` (the tray card's scrolling list, D108). */
const MOCK_MORE: Array<{ dir: string; account: ClaudeCodeAccount }> = [2, 3, 4].map((n) => ({
  dir: `C:\\Users\\ada\\.claude-account-${n}`,
  account: { email: `ada+${n}@example.com`, name: 'Ada Lovelace', orgName: null, orgUuid: `00000000-0000-4000-8000-00000000000${n + 1}` },
}));

interface CodexLevels {
  /** The 5-hour window. */
  short: number;
  weekly: number;
  /** A per-model bucket's weekly window (GPT-5.3-Codex-Spark), when the plan has one. */
  spark?: number;
}

const CODEX_LEVELS: Record<'chatgpt' | 'side', CodexLevels> = {
  chatgpt: { short: 41, weekly: 58, spark: 22 },
  side: { short: 18, weekly: 46 },
};

const CODEX_SHORT_RESET_IN = 3 * HOUR + 4 * 60_000;
const CODEX_WEEKLY_RESET_IN = 2 * DAY + 9 * HOUR + 40 * 60_000;

/** `account/rateLimits/read` as Codex 0.171's app server answers it (src/main/fixtures/codex-rate-limits-2026-11.json). */
export function mockCodexLimits(now: number, levels: CodexLevels, plan = 'pro'): unknown {
  const at = (offsetMs: number) => Math.round((now + offsetMs) / 1000);
  const bucket = (limitId: string, limitName: string | null, short: number, weekly: number) => ({
    limitId,
    limitName,
    normalModelSlug: null,
    primary: { usedPercent: short, windowDurationMins: 300, resetsAt: at(CODEX_SHORT_RESET_IN) },
    secondary: { usedPercent: weekly, windowDurationMins: 10080, resetsAt: at(CODEX_WEEKLY_RESET_IN) },
    credits: { hasCredits: false, unlimited: false, balance: '0' },
    individualLimit: null,
    spendControlReached: false,
    planType: plan,
    rateLimitReachedType: null,
  });
  const main = bucket('codex', null, levels.short, levels.weekly);
  return {
    ordinaryUsageAllowed: true,
    rateLimits: main,
    rateLimitsByLimitId: {
      codex: main,
      ...(levels.spark !== undefined ? { codex_bengalfox: bucket('codex_bengalfox', 'GPT-5.3-Codex-Spark', 6, levels.spark) } : {}),
    },
    rateLimitResetCredits: { availableCount: 1, credits: null },
    accountId: 'mock-chatgpt-account',
    rateLimitUpsell: null,
  };
}

interface Levels {
  session: number;
  weekly: number;
  fable: number;
  spend?: number;
  /** Only the two main limits, without the per-model row and app breakdown. */
  basic?: boolean;
}

const LEVELS: Record<'normal' | 'warning' | 'critical' | 'forecast', Levels> = {
  normal: { session: 23, weekly: 52, fable: 37 },
  warning: { session: 78, weekly: 64, fable: 81 },
  critical: { session: 96, weekly: 91, fable: 88, spend: 31 },
  forecast: { session: 62, weekly: 64, fable: 45 },
};

const SESSION_RESET_IN = 2 * HOUR + 17 * MIN;
const WEEKLY_RESET_IN = 4 * DAY + 17 * HOUR + 12 * MIN;

/** A raw response shaped like the real /api/oauth/usage payload. */
export function mockRawUsage(now: number, levels: Levels): unknown {
  const iso = (offsetMs: number) => new Date(now + offsetMs).toISOString();
  const weeklyReset = iso(WEEKLY_RESET_IN);
  return {
    limits: [
      { kind: 'session', group: 'session', percent: levels.session, severity: 'normal', resets_at: iso(SESSION_RESET_IN), scope: null, is_active: false },
      { kind: 'weekly_all', group: 'weekly', percent: levels.weekly, severity: 'normal', resets_at: weeklyReset, scope: null, is_active: true },
      {
        kind: 'weekly_scoped',
        group: 'weekly',
        percent: levels.fable,
        severity: 'normal',
        resets_at: weeklyReset,
        scope: { model: { id: null, display_name: 'Fable' }, surface: null },
        is_active: false,
      },
    ].slice(0, levels.basic ? 2 : undefined),
    seven_day_breakdown: levels.basic ? undefined : {
      rows: [
        { key: 'claude_code', display_name: 'Claude Code', percent: 74 },
        { key: 'chat', display_name: 'Chats', percent: 16 },
        { key: 'cowork', display_name: 'Cowork', percent: 10 },
        { key: 'other', display_name: 'Other', percent: 0 },
      ],
    },
    spend: {
      enabled: levels.spend !== undefined,
      percent: levels.spend ?? 0,
      severity: 'normal',
      used: { amount_minor: Math.round(4000 * ((levels.spend ?? 0) / 100)), currency: 'GBP', exponent: 2 },
      limit: { amount_minor: 4000, currency: 'GBP', exponent: 2 },
    },
  };
}

export function isMockScenario(value: string): value is MockScenario {
  return (MOCK_SCENARIOS as readonly string[]).includes(value);
}

export interface MockSetup {
  /** Custom fixtures supply their own arrangement in a clean, in-memory store. */
  customGroups?: CustomGroup[];
  compactAccounts?: string[];
  free?: { account: string; position: { x: number; y: number } };
  sources: Partial<Record<SourceId, UsageSource>>;
  initialSnapshot: UsageSnapshot | null;
  /** Source mode the scenario needs (Claude windows). */
  mode: ClaudeSourceMode;
  /** Source mode of ChatGPT windows. */
  codexMode: CodexSourceMode;
  /** Start in lock (click-through) mode. */
  locked: boolean;
  /** Usage history to start with (the pace forecast needs earlier points). */
  history: HistoryPoint[];
  /** The main window's account: a Claude Code folder or a ChatGPT key (`codex:…`); null: no account yet (D104). */
  folder: { dir: string; account: ClaudeCodeAccount } | null;
  /** Pretend a downloaded update waits for a restart (the coral dots, D56). */
  updateReady: boolean;
  /** More accounts, each in a window of its own after the main one (Phase 7). */
  extraWindows: Array<{
    folder: { dir: string; account: ClaudeCodeAccount };
    sources: Partial<Record<SourceId, UsageSource>>;
    initialSnapshot?: UsageSnapshot | null;
    history?: HistoryPoint[];
  }>;
  /**
   * The user's Claude Code (Phase 8): found or not, a background renewal that never ends (`renewing`),
   * or one that can't reach Anthropic (`renew-offline`, D111).
   */
  claudeCode: { installed: boolean; renewing: boolean; unreachable: boolean };
  /** The user's Codex (Phase 12): found or not. */
  codex: { installed: boolean };
}

/** Codex's sources with fake I/O: signed in with `levels`, not signed in (null), or nothing to read. */
function codexSources(levels: CodexLevels | null, options: { email?: string; plan?: string; logAgeMs?: number | null; installed?: boolean } = {}): Partial<Record<SourceId, UsageSource>> {
  const read = (): Promise<CodexRead> =>
    delay({
      account: levels
        ? { account: { type: 'chatgpt', email: options.email ?? MOCK_CHATGPT.account.email, planType: options.plan ?? 'pro', workspaceName: null }, requiresOpenaiAuth: true }
        : { account: null, requiresOpenaiAuth: true },
      limits: levels ? mockCodexLimits(Date.now(), levels, options.plan) : null,
      version: '0.171.0',
    });
  const logAge = options.logAgeMs ?? null;
  return {
    codex: new CodexSource({ findCodex: () => (options.installed === false ? null : 'codex'), read, now: Date.now }),
    'codex-logs': new CodexLogsSource({
      readLatest: async () => {
        if (logAge === null || !levels) return null;
        const at = Date.now() - logAge;
        const sec = (ms: number) => Math.round((at + ms) / 1000);
        return {
          at,
          accountId: 'mock-chatgpt-account',
          limits: {
            limit_id: 'codex',
            primary: { used_percent: levels.short, window_minutes: 300, resets_at: sec(CODEX_SHORT_RESET_IN) },
            secondary: { used_percent: levels.weekly, window_minutes: 10080, resets_at: sec(CODEX_WEEKLY_RESET_IN) },
            credits: { has_credits: false, unlimited: false, balance: '0' },
            plan_type: options.plan ?? 'pro',
          },
        };
      },
      expectedAccountId: () => null,
      logsOnly: () => true,
      now: Date.now,
    }),
  };
}

/** The 5-hour window filling at 0.4 %/min for its last 90 min: "At this pace" shows on the ChatGPT card too. */
function codexForecastHistory(now: number, levels: CodexLevels): HistoryPoint[] {
  const iso = (ms: number) => new Date(ms).toISOString();
  const points: HistoryPoint[] = [];
  for (let ago = 90 * MIN; ago > 0; ago -= 5 * MIN) {
    points.push({
      t: now - ago,
      m: {
        session: { p: levels.short - 0.4 * (ago / MIN), r: iso(now + CODEX_SHORT_RESET_IN) },
        weekly_all: { p: levels.weekly, r: iso(now + CODEX_WEEKLY_RESET_IN) },
      },
    });
  }
  return points;
}

/**
 * A day of polls every 5 min leading up to `now`, as if usage had grown steadily: the session by
 * 0.5 %/min over its last 100 min, the weekly limit by 14 % a day, Fable flat (no forecast).
 */
function forecastHistory(now: number): HistoryPoint[] {
  const iso = (ms: number) => new Date(ms).toISOString();
  const levels = LEVELS.forecast;
  const points: HistoryPoint[] = [];
  for (let ago = 24 * HOUR; ago > 0; ago -= 5 * MIN) {
    const minutes = ago / MIN;
    const m: HistoryPoint['m'] = {
      weekly_all: { p: levels.weekly - (14 * minutes) / (24 * 60), r: iso(now + WEEKLY_RESET_IN) },
      'weekly_scoped:fable': { p: levels.fable, r: iso(now + WEEKLY_RESET_IN) },
    };
    if (minutes <= 100) m.session = { p: levels.session - 0.5 * minutes, r: iso(now + SESSION_RESET_IN) };
    points.push({ t: now - ago, m });
  }
  return points;
}

const delay = <T>(value: T, ms = 400) => new Promise<T>((resolve) => setTimeout(() => resolve(value), ms));

export function createMockSource(scenario: MockScenario, scale = 1): MockSetup {
  const now = Date.now();
  const credentials: ClaudeCredentials = {
    accessToken: 'mock-token',
    expiresAt: now + 8 * HOUR,
    refreshTokenExpiresAt: null,
    subscriptionType: 'max',
    rateLimitTier: 'default_claude_max_20x',
    source: 'file',
  };
  const expired = { ...credentials, expiresAt: now - 2 * HOUR };
  /** Expired, and the sign-in itself is over (the refresh token's expiry has passed). */
  const ended = { ...expired, refreshTokenExpiresAt: now - HOUR };
  const staleSnapshot = (ageMs: number): UsageSnapshot => ({
    ...parseUsage(mockRawUsage(now - ageMs, LEVELS.normal), 'Max 20×', new Date(now - ageMs)),
    account: accountInfo(MOCK_ACCOUNT),
  });
  const desktopSample = (ageMs: number) => ({ t: now - ageMs, org: MOCK_ORG, u: { fh: LEVELS.normal.session, sd: LEVELS.normal.weekly } });

  const claudeCode = (
    read: () => Promise<ClaudeCredentials>,
    fetchUsage: () => Promise<unknown> = () => delay(mockRawUsage(Date.now(), LEVELS.normal)),
    account: ClaudeCodeAccount = MOCK_ACCOUNT,
  ) => new ClaudeCodeSource({ readCredentials: read, fetchUsage, readAccount: async () => account, now: Date.now });
  // Claude Desktop's samples count only for an account of the same org (D51, D104).
  const desktop = (sampleAgeMs: number | null, account = MOCK_ACCOUNT) =>
    new DesktopSource({
      readHistory: async () => (sampleAgeMs === null ? null : JSON.stringify({ version: 2, samples: [desktopSample(sampleAgeMs)] })),
      claudeCodeAccount: async () => account,
      orgMatch: () => 'strict',
      now: Date.now,
    });
  const noCredentials = () => Promise.reject(new CredentialsNotFoundError('mock'));

  const setup = (
    sources: Partial<Record<SourceId, UsageSource>>,
    options: {
      initialSnapshot?: UsageSnapshot | null;
      mode?: ClaudeSourceMode;
      codexMode?: CodexSourceMode;
      locked?: boolean;
      history?: HistoryPoint[];
      folder?: MockSetup['folder'];
      updateReady?: boolean;
      extraWindows?: MockSetup['extraWindows'];
      claudeCode?: Partial<MockSetup['claudeCode']>;
      codex?: Partial<MockSetup['codex']>;
    } = {},
  ): MockSetup => ({
    sources: {
      'claude-code': sources['claude-code'] ?? claudeCode(noCredentials),
      'claude-desktop': sources['claude-desktop'] ?? desktop(null),
      ...codexSources(null),
      ...(sources.codex ? { codex: sources.codex } : {}),
      ...(sources['codex-logs'] ? { 'codex-logs': sources['codex-logs'] } : {}),
    },
    initialSnapshot: options.initialSnapshot ?? null,
    mode: options.mode ?? 'auto',
    codexMode: options.codexMode ?? 'auto',
    locked: options.locked ?? false,
    history: options.history ?? [],
    folder: options.folder === undefined ? MOCK_MAIN : options.folder,
    updateReady: options.updateReady ?? false,
    extraWindows: options.extraWindows ?? [],
    claudeCode: { installed: true, renewing: false, unreachable: false, ...options.claudeCode },
    codex: { installed: true, ...options.codex },
  });
  const withLevels = (levels: Levels, account = MOCK_ACCOUNT) =>
    claudeCode(() => delay(credentials, 0), () => delay(mockRawUsage(Date.now(), levels)), account);

  switch (scenario) {
    case 'normal':
    case 'warning':
      return setup({ 'claude-code': withLevels(LEVELS[scenario]) });
    case 'critical':
      return setup({ 'claude-code': withLevels(LEVELS.critical, MOCK_TEAM_ACCOUNT) });
    case 'expired':
      return setup({ 'claude-code': claudeCode(() => delay(expired, 0)) }, { initialSnapshot: staleSnapshot(2 * HOUR + 14 * MIN) });
    case 'no-credentials':
      return setup({});
    case 'rate-limited':
      return setup(
        { 'claude-code': claudeCode(() => delay(credentials, 0), () => Promise.reject(new UsageHttpError(429, 300))) },
        { initialSnapshot: staleSnapshot(9 * MIN) },
      );
    case 'offline':
      return setup(
        { 'claude-code': claudeCode(() => delay(credentials, 0), () => Promise.reject(new Error('net::ERR_INTERNET_DISCONNECTED'))) },
        { initialSnapshot: staleSnapshot(26 * MIN) },
      );
    case 'loading':
      return setup({ 'claude-code': claudeCode(() => delay(credentials, 0), () => new Promise<never>(() => {})) });
    case 'via-desktop':
      // Claude Code's token is expired and "renews" after a minute: Auto shows Claude Desktop's
      // sample, then switches back to Claude Code on its own.
      return setup({
        'claude-code': claudeCode(() => delay(Date.now() - now < MIN ? expired : credentials, 0)),
        'claude-desktop': desktop(6 * MIN),
      });
    case 'desktop-unavailable':
      // The cached sample carries no account (as when Desktop's org isn't Claude Code's).
      return setup({ 'claude-desktop': desktop(3 * HOUR) }, { mode: 'claude-desktop', initialSnapshot: desktopSnapshot(desktopSample(3 * HOUR)) });
    case 'forecast':
      return setup({ 'claude-code': withLevels(LEVELS.forecast) }, { history: forecastHistory(now) });
    case 'locked':
      return setup({ 'claude-code': withLevels(LEVELS.normal) }, { locked: true });
    case 'other-account':
      // A team account whose sign-in has expired, nothing cached yet; Claude Desktop has only another
      // account's org, which doesn't count for it.
      return setup(
        {
          'claude-code': claudeCode(() => delay(expired, 0), undefined, MOCK_FOLDER.account),
          'claude-desktop': desktop(6 * MIN, MOCK_FOLDER.account),
        },
        { folder: MOCK_FOLDER },
      );
    case 'update-ready':
      return setup({ 'claude-code': withLevels(LEVELS.normal) }, { updateReady: true });
    case 'several-accounts':
      // Two accounts, each in its own window with its own numbers.
      return setup(
        { 'claude-code': withLevels(LEVELS.normal) },
        {
          extraWindows: [
            {
              folder: MOCK_FOLDER,
              sources: {
                'claude-code': withLevels(LEVELS.warning, MOCK_FOLDER.account),
                'claude-desktop': desktop(null, MOCK_FOLDER.account),
              },
            },
          ],
        },
      );
    case 'first-run':
      // No account yet (a fresh install, D104): the card asks to sign in to Claude or ChatGPT.
      return setup({}, { folder: null });
    case 'renewing':
      // Expired hours ago; Claude Code renews it in the background (here: without end).
      return setup({ 'claude-code': claudeCode(() => delay(expired, 0)) }, { initialSnapshot: staleSnapshot(5 * HOUR + 40 * MIN), claudeCode: { renewing: true } });
    case 'renew-offline':
      // Expired, and the renewal can't reach Anthropic (offline, a VPN reconnecting): no *Sign in* (D111).
      return setup({ 'claude-code': claudeCode(() => delay(expired, 0)) }, { initialSnapshot: staleSnapshot(1 * HOUR + 5 * MIN), claudeCode: { unreachable: true } });
    case 'sign-in-again':
      // The sign-in itself is over: renewing can't help, only signing in again.
      return setup({ 'claude-code': claudeCode(() => delay(ended, 0)) }, { initialSnapshot: staleSnapshot(3 * DAY + 2 * HOUR) });
    case 'leftover-sign-in':
      // An old, expired sign-in in a `.claude` folder that outlived Claude Code itself (D72).
      return setup({ 'claude-code': claudeCode(() => delay(expired, 0)) }, { claudeCode: { installed: false } });
    case 'chatgpt':
      // A ChatGPT Pro account through Codex (Phase 12): the 5-hour and weekly limits, a per-model
      // limit, a banked reset and the pace forecast.
      return setup(codexSources(CODEX_LEVELS.chatgpt), { folder: MOCK_CHATGPT, history: codexForecastHistory(now, CODEX_LEVELS.chatgpt) });
    case 'claude-and-chatgpt':
      // Claude and ChatGPT side by side, each in its own window.
      return setup(
        { 'claude-code': withLevels(LEVELS.normal) },
        { extraWindows: [{ folder: MOCK_CHATGPT, sources: codexSources(CODEX_LEVELS.side, { plan: 'plus' }) }] },
      );
    case 'chatgpt-sign-in':
      // Codex is here but not signed in: the card offers Codex's ChatGPT sign-in.
      return setup(codexSources(null), { folder: MOCK_CHATGPT });
    case 'chatgpt-no-codex':
      // No Codex on this computer: the card says where to get it.
      return setup(codexSources(null, { installed: false }), { folder: MOCK_CHATGPT, codex: { installed: false } });
    case 'chatgpt-logs':
      // *Codex session logs only*: the limits Codex wrote 12 minutes ago, no process, no network.
      return setup(codexSources(CODEX_LEVELS.chatgpt, { logAgeMs: 12 * MIN }), { folder: MOCK_CHATGPT, codexMode: 'codex-logs' });
    case 'custom-grid':
    case 'custom-grid-3':
    case 'custom-grid-four':
    case 'custom-grid-single':
    case 'custom-drag':
    case 'custom-drag-transfer':
    case 'custom-drag-joined':
    case 'custom-drag-detached':
    case 'custom-controls':
    case 'custom-folded':
    case 'custom-groups': {
      // Keep the five expanded cards within a 1280 × 680 DIP work area.
      const claude = (label: string, usage: Levels) => {
        const levels = { ...usage, basic: true };
        const account = { ...MOCK_ACCOUNT, email: `${label}@example.com`, orgName: null };
        // Avoid anchoring the final card to an interim loading pill's right or bottom edge.
        const initialSnapshot = { ...parseUsage(mockRawUsage(now, levels), 'Max 20×', new Date(now)), account: accountInfo(account) };
        return { folder: { dir: `/mock/claude/${label}`, account }, sources: { 'claude-code': withLevels(levels, account) }, initialSnapshot };
      };
      const work = claude('work', LEVELS.normal);
      const chat = { dir: codexKey('/mock/chat/work'), account: { ...MOCK_CHATGPT.account, email: 'work.chat@example.com' } };
      const home = claude('home', LEVELS.warning);
      const study = claude('study', LEVELS.forecast);
      const free = claude('free', { session: 31, weekly: 48, fable: 26 });
      const position = (x: number) => ({ x: Math.round(x * scale), y: 16 });
      const columns = DEFAULT_GRID_COLUMNS;
      const chatWindow = { folder: chat, sources: codexSources(CODEX_LEVELS.side, { email: chat.account.email }) };
      if (scenario === 'custom-controls' || scenario === 'custom-folded') {
        const folded = scenario === 'custom-folded';
        return {
          ...setup(work.sources, {
            folder: work.folder, initialSnapshot: work.initialSnapshot, extraWindows: [chatWindow, home, study, free],
          }),
          compactAccounts: [work.folder.dir, chat.dir, study.folder.dir],
          customGroups: [
            { ...DEFAULT_PRESENTATION, id: 'work', name: 'Work', layout: 'vertical', columns, position: position(16),
              order: [work.folder.dir, chat.dir], accent: 'teal', opacity: 0.9, locked: true, collapsed: folded },
            { ...DEFAULT_PRESENTATION, id: 'personal', layout: 'grid', columns, position: position(372),
              name: folded ? 'پروژه‌های کاری و همکاری با تیم طراحی و توسعهٔ نرم‌افزار' : 'Personal',
              order: [home.folder.dir, study.folder.dir], accent: 'violet', collapsed: true },
            { ...DEFAULT_PRESENTATION, id: 'archive', name: 'Archive', layout: 'vertical', columns,
              order: [free.folder.dir], position: { x: 16, y: Math.round(320 * scale) }, hidden: true, accent: 'amber' },
          ],
        };
      }
      const drag = scenario.startsWith('custom-drag');
      if (!drag && scenario !== 'custom-groups') {
        const single = scenario === 'custom-grid-single';
        const four = scenario === 'custom-grid-four';
        const three = scenario === 'custom-grid-3';
        const order = single ? [work.folder.dir] : [work.folder.dir, chat.dir, home.folder.dir, study.folder.dir];
        if (!single && !four) order.push(free.folder.dir);
        const extra = single ? [] : [chatWindow, home, study, free];
        const customGroups: CustomGroup[] = [{
          ...DEFAULT_PRESENTATION, id: 'projects', name: single ? 'پروژه‌های کاری و همکاری با تیم طراحی و توسعهٔ نرم‌افزار' : 'Projects',
          layout: 'grid', columns: single ? 4 : three ? 3 : columns, order, position: position(16),
        }];
        if (four) {
          const other = claude('research', LEVELS.normal);
          extra.push(other);
          customGroups.push({ ...DEFAULT_PRESENTATION, id: 'research', name: 'Research', layout: 'vertical', columns, position: position(780), order: [other.folder.dir] });
        }
        return {
          ...setup(work.sources, { folder: work.folder, initialSnapshot: work.initialSnapshot, extraWindows: extra }),
          customGroups,
          compactAccounts: single ? order : order.slice(three ? 3 : 2),
          ...(four ? { free: { account: free.folder.dir, position: { x: position(780).x, y: Math.round(360 * scale) } } } : {}),
        };
      }
      // Study moves from Personal into Work. Free fills the last cell, then Study detaches.
      const transferred = drag && scenario !== 'custom-drag';
      const joined = scenario === 'custom-drag-joined' || scenario === 'custom-drag-detached';
      const workOrder = [work.folder.dir, chat.dir];
      if (transferred && scenario !== 'custom-drag-detached') workOrder.push(study.folder.dir);
      if (joined) workOrder.push(free.folder.dir);
      return {
        ...setup(work.sources, {
          folder: work.folder,
          initialSnapshot: work.initialSnapshot,
          extraWindows: [chatWindow, home, study, free],
        }),
        customGroups: [
          { ...DEFAULT_PRESENTATION, id: 'work', name: 'Work', layout: drag ? 'grid' : 'horizontal', columns, position: position(16), order: workOrder },
          { ...DEFAULT_PRESENTATION, id: 'personal', name: 'Personal', layout: 'vertical', columns, position: position(720), order: transferred ? [home.folder.dir] : [home.folder.dir, study.folder.dir] },
        ],
        ...(drag ? { compactAccounts: [home.folder.dir, study.folder.dir, free.folder.dir] } : {}),
        free: { account: joined ? study.folder.dir : free.folder.dir, position: { x: 16, y: Math.round((drag ? 480 : 384) * scale) } },
      };
    }
    case 'many-accounts': {
      // Six windows: more accounts than the tray card shows at once, so its list scrolls (D108).
      const claudeWindow = (folder: { dir: string; account: ClaudeCodeAccount }, levels: Levels) => ({
        folder,
        sources: { 'claude-code': withLevels(levels, folder.account), 'claude-desktop': desktop(null, folder.account) },
      });
      return setup(
        { 'claude-code': withLevels(LEVELS.normal) },
        {
          extraWindows: [
            claudeWindow(MOCK_FOLDER, LEVELS.warning),
            { folder: MOCK_CHATGPT, sources: codexSources(CODEX_LEVELS.chatgpt) },
            claudeWindow(MOCK_MORE[0]!, LEVELS.critical),
            claudeWindow(MOCK_MORE[1]!, LEVELS.forecast),
            claudeWindow(MOCK_MORE[2]!, LEVELS.normal),
          ],
        },
      );
    }
  }
}
