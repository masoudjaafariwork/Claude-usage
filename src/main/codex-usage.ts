// Turns what Codex reports about a ChatGPT plan's limits into a UsageSnapshot (Phase 12): its app
// server's `account/rateLimits/read` answer (camelCase) and the `rate_limits` records in its session
// logs (snake_case). Both describe the same buckets: `codex` (the plan's allowance, shared by Codex,
// ChatGPT Work, ChatGPT for Excel and Workspace Agents) and, for some plans, per-model buckets — each
// with a short window (5 hours) and a long one (weekly). Codex changes often, so parsing is tolerant
// like usage-parse.ts: unknown fields are ignored, a field is used only after its type is checked.
// Pure module.
import type { AccountInfo, CreditsInfo, LimitMeter, SourceId, UsageSnapshot } from '../shared/types';
import { UsageParseError, severityFor } from './usage-parse';

type Json = Record<string, unknown>;

const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

/** The plan's main bucket; every other bucket is a per-model (or other) quota. */
export const MAIN_BUCKET = 'codex';
const DAY_MINUTES = 24 * 60;
const WEEK_MINUTES = 7 * DAY_MINUTES;

/** One usage window of a bucket, in one shape for both inputs. */
interface Window {
  usedPercent: number;
  /** Window length in minutes; null when unknown. */
  minutes: number | null;
  /** Unix seconds; null when unknown (or no window running). */
  resetsAt: number | null;
}

interface Bucket {
  id: string;
  name: string | null;
  primary: Window | null;
  secondary: Window | null;
  credits: CreditsInfo | null;
  hasCredits: boolean;
  planType: string | null;
  reachedType: string | null;
  /** Spend control of a workspace member: share used of the member's own limit. */
  individual: { percent: number; resetsAt: number | null } | null;
}

/** Reads a field under its camelCase or snake_case name. */
const field = (o: Json, camel: string, snake: string): unknown => (o[camel] !== undefined ? o[camel] : o[snake]);

function window(v: unknown): Window | null {
  if (!isObject(v)) return null;
  const usedPercent = num(field(v, 'usedPercent', 'used_percent'));
  if (usedPercent === null) return null;
  return {
    usedPercent,
    minutes: num(field(v, 'windowDurationMins', 'window_minutes')),
    resetsAt: num(field(v, 'resetsAt', 'resets_at')),
  };
}

function bucket(v: unknown, fallbackId: string): Bucket | null {
  if (!isObject(v)) return null;
  const credits = field(v, 'credits', 'credits');
  const individual = field(v, 'individualLimit', 'individual_limit');
  const remaining = isObject(individual) ? num(field(individual, 'remainingPercent', 'remaining_percent')) : null;
  const b: Bucket = {
    id: str(field(v, 'limitId', 'limit_id')) ?? fallbackId,
    name: str(field(v, 'limitName', 'limit_name')),
    primary: window(v.primary),
    secondary: window(v.secondary),
    credits: isObject(credits)
      ? { balance: str(credits.balance), unlimited: credits.unlimited === true }
      : null,
    hasCredits: isObject(credits) && field(credits, 'hasCredits', 'has_credits') === true,
    planType: str(field(v, 'planType', 'plan_type')),
    reachedType: str(field(v, 'rateLimitReachedType', 'rate_limit_reached_type')),
    individual:
      remaining !== null && isObject(individual)
        ? { percent: Math.max(0, 100 - remaining), resetsAt: num(field(individual, 'resetsAt', 'resets_at')) }
        : null,
  };
  return b.primary || b.secondary || b.individual ? b : null;
}

/** "5-hour limit", "Weekly limit", "3-day limit" — from the window's length. */
function windowName(minutes: number | null, fallback: 'short' | 'long'): { label: string; short: string } {
  if (minutes === null) return fallback === 'short' ? { label: 'Short-term limit', short: 'Now' } : { label: 'Weekly limit', short: 'Week' };
  if (minutes === WEEK_MINUTES) return { label: 'Weekly limit', short: 'Week' };
  if (minutes < 60) return { label: `${minutes}-minute limit`, short: `${minutes}m` };
  if (minutes < DAY_MINUTES) {
    const hours = Math.round((minutes / 60) * 10) / 10;
    return { label: `${hours}-hour limit`, short: `${hours}h` };
  }
  const days = Math.round((minutes / DAY_MINUTES) * 10) / 10;
  return { label: `${days}-day limit`, short: `${days}d` };
}

const iso = (unixSeconds: number | null) => (unixSeconds === null ? null : new Date(unixSeconds * 1000).toISOString());

/** A model slug as a name: "gpt-5.3-codex-spark" → "GPT-5.3-Codex-Spark". */
function bucketName(b: Bucket): string {
  if (b.name) return b.name;
  return b.id
    .split(/[-_]/)
    .filter(Boolean)
    .map((part) => (/^gpt$/i.test(part) ? 'GPT' : part.charAt(0).toUpperCase() + part.slice(1)))
    .join('-');
}

/** The pill's label of a model: its last word ("GPT-5.3-Codex-Spark" → "Spark"), unless that is only a number. */
export function shortModelName(name: string): string {
  const last = name.split(/[\s·-]+/).filter(Boolean).at(-1) ?? name;
  return /^[\d.]+$/.test(last) || last.length < 3 ? name : last;
}

/**
 * The meters of all buckets. The main bucket's short window is the session (the card's ring) and
 * its long window "Weekly limit", with the ids Claude's limits use (`session`, `weekly_all`), so the
 * compact pill, its *Compact mode shows* switches and the pace forecast work unchanged. A bucket of
 * one model gets "<model> · 5-hour" / "<model> · weekly" meters, the weekly one in the weekly group
 * (one more ring in the pill, which the menu can hide, as Claude's per-model limits, D33).
 */
function meters(buckets: readonly Bucket[]): LimitMeter[] {
  const out: LimitMeter[] = [];
  const meter = (id: string, group: LimitMeter['group'], label: string, short: string | undefined, w: { usedPercent: number; resetsAt: number | null }): LimitMeter => ({
    id,
    group,
    label,
    percent: w.usedPercent,
    severity: severityFor(w.usedPercent),
    resetsAt: iso(w.resetsAt),
    isActive: false,
    ...(short ? { short } : {}),
  });
  const main = buckets.find((b) => b.id === MAIN_BUCKET) ?? buckets[0];
  for (const b of buckets) {
    const isMain = b === main;
    const windows = [
      { w: b.primary, slot: 'primary' as const },
      { w: b.secondary, slot: 'secondary' as const },
    ];
    for (const { w, slot } of windows) {
      if (!w) continue;
      const long = w.minutes !== null ? w.minutes >= DAY_MINUTES : slot === 'secondary';
      const name = windowName(w.minutes, long ? 'long' : 'short');
      if (isMain) {
        // Weekly-only plans have no short window: the weekly one is then the only meter.
        const id = long ? 'weekly_all' : 'session';
        if (out.some((m) => m.id === id)) continue;
        out.push(meter(id, long ? 'weekly' : 'session', name.label, long ? undefined : name.short, w));
      } else {
        const model = bucketName(b);
        const suffix = long ? (w.minutes === WEEK_MINUTES || w.minutes === null ? 'weekly' : name.short) : name.short;
        out.push(meter(`codex_bucket:${b.id.toLowerCase()}:${slot}`, long ? 'weekly' : 'other', `${model} · ${suffix}`, long ? shortModelName(model) : undefined, w));
      }
    }
    if (isMain && b.individual) {
      out.push(meter('codex_spend_control', 'other', 'Your workspace spend limit', undefined, { usedPercent: b.individual.percent, resetsAt: b.individual.resetsAt }));
    }
  }
  const order: Record<LimitMeter['group'], number> = { session: 0, weekly: 1, other: 2 };
  return out
    .map((m, i) => ({ m, i }))
    .sort((a, b) => order[a.m.group] - order[b.m.group] || (a.m.id === 'weekly_all' ? -1 : b.m.id === 'weekly_all' ? 1 : a.i - b.i))
    .map(({ m }) => m);
}

/** ChatGPT plan names, from Codex's `planType` (unknown ones are humanized). */
const PLAN_NAMES: Record<string, string> = {
  free: 'Free',
  go: 'Go',
  plus: 'Plus',
  pro: 'Pro',
  prolite: 'Pro Lite',
  promax: 'Pro Max',
  team: 'Team',
  business: 'Business',
  self_serve_business_prolite: 'Business',
  self_serve_business_usage_based: 'Business',
  enterprise: 'Enterprise',
  ent26: 'Enterprise',
  enterprise_cbp_automation: 'Enterprise',
  enterprise_cbp_usage_based: 'Enterprise',
  edu: 'Edu',
  edu_plus: 'Edu Plus',
  edu_pro: 'Edu Pro',
  sci: 'Science',
  sci_plus: 'Science Plus',
};

export function formatCodexPlan(planType: string | null): string | null {
  const type = planType?.trim().toLowerCase();
  if (!type || type === 'unknown') return null;
  return PLAN_NAMES[type] ?? type.replace(/[_-]+/g, ' ').replace(/^\w/, (c) => c.toUpperCase());
}

/** Why included usage stopped, when it is a workspace's credits or limit rather than the plan's own limit. */
const REACHED_NOTICES: Record<string, string> = {
  workspace_owner_credits_depleted: 'Your workspace is out of credits.',
  workspace_member_credits_depleted: 'Your credits in this workspace are used up.',
  workspace_owner_usage_limit_reached: 'Your workspace has reached its usage limit.',
  workspace_member_usage_limit_reached: 'You have reached your usage limit in this workspace.',
};

interface Parsed {
  buckets: Bucket[];
  bankedResets: number | null;
  accountId: string | null;
}

function build(parsed: Parsed, fetchedAt: Date, source: SourceId, account: AccountInfo | null, planType: string | null): UsageSnapshot {
  const list = meters(parsed.buckets);
  if (list.length === 0) throw new UsageParseError('Codex reported no recognizable limits');
  const main = parsed.buckets.find((b) => b.id === MAIN_BUCKET) ?? parsed.buckets[0];
  const credits = main?.credits && (main.hasCredits || main.credits.unlimited) ? main.credits : null;
  const notice = parsed.buckets.map((b) => (b.reachedType ? REACHED_NOTICES[b.reachedType] : undefined)).find(Boolean) ?? null;
  return {
    fetchedAt: fetchedAt.toISOString(),
    plan: formatCodexPlan(planType ?? main?.planType ?? null),
    account,
    meters: list,
    breakdown: [],
    spend: null,
    source,
    credits,
    bankedResets: parsed.bankedResets,
    notice,
    accountId: parsed.accountId,
  };
}

/**
 * Codex's app server, `account/rateLimits/read` (v2 protocol; seen with Codex 0.171): `rateLimits`
 * (the main bucket, kept for older clients) and `rateLimitsByLimitId` (every bucket), plus
 * `rateLimitResetCredits.availableCount` and `accountId`. Older Codex versions send only `rateLimits`.
 */
export function parseCodexRateLimits(raw: unknown, fetchedAt: Date, account: AccountInfo | null, planType: string | null = null): UsageSnapshot {
  if (!isObject(raw)) throw new UsageParseError('Codex rate limits are not a JSON object');
  const buckets: Bucket[] = [];
  const byId = raw.rateLimitsByLimitId;
  if (isObject(byId)) {
    for (const [id, value] of Object.entries(byId)) {
      const b = bucket(value, id);
      if (b && !buckets.some((known) => known.id === b.id)) buckets.push(b);
    }
  }
  const single = bucket(raw.rateLimits, MAIN_BUCKET);
  if (single && !buckets.some((b) => b.id === single.id)) buckets.unshift(single);
  const reset = raw.rateLimitResetCredits;
  return build(
    {
      buckets,
      bankedResets: isObject(reset) ? num(reset.availableCount) : null,
      accountId: str(raw.accountId),
    },
    fetchedAt,
    'codex',
    account,
    planType,
  );
}

/** Codex's `account/read`: whose ChatGPT sign-in it is (no secrets). */
export interface CodexAccount {
  /** 'chatgpt', 'apiKey', … — or null when Codex isn't signed in. */
  type: string | null;
  email: string | null;
  planType: string | null;
  workspaceName: string | null;
}

export function parseCodexAccount(raw: unknown): CodexAccount {
  const account = isObject(raw) && isObject(raw.account) ? raw.account : null;
  return {
    type: account ? str(account.type) : null,
    email: account ? str(account.email) : null,
    planType: account ? str(account.planType) : null,
    workspaceName: account ? str(account.workspaceName) : null,
  };
}

/** The card's account line for a ChatGPT sign-in: the e-mail, and a workspace's name below it. */
export function codexAccountInfo(account: CodexAccount): AccountInfo | null {
  if (!account.email && !account.workspaceName) return null;
  return { email: account.email, name: null, organization: account.workspaceName };
}

/**
 * One `rate_limits` record from Codex's session log (a `token_count` event): the main bucket only,
 * in snake_case, `resets_at` in Unix seconds. `at`: the event's time.
 */
export function parseCodexLogLimits(raw: unknown, at: Date, accountId: string | null): UsageSnapshot {
  const b = bucket(raw, MAIN_BUCKET);
  if (!b) throw new UsageParseError('Codex log record has no recognizable limits');
  return build({ buckets: [b], bankedResets: null, accountId }, at, 'codex-logs', null, null);
}
