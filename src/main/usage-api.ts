// HTTP client for the usage endpoint that backs Claude → Settings → Usage.
// Uses Electron's `net.fetch` (Chromium network stack) so system proxy / VPN settings apply.
import { net } from 'electron';
import type { LogFn } from './log';
import { UsageHttpError, errorBodySummary, parseRetryAfter } from './usage-errors';

export const USAGE_URL = 'https://api.anthropic.com/api/oauth/usage';
const REQUEST_TIMEOUT_MS = 20_000;
/** The most of an error body kept (it says whose refusal a 401 / 403 is, D111). */
const MAX_ERROR_BODY = 4096;

export async function fetchUsageJson(accessToken: string, userAgent: string, log: LogFn): Promise<unknown> {
  const started = Date.now();
  const response = await net.fetch(USAGE_URL, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'anthropic-beta': 'oauth-2025-04-20',
      'User-Agent': userAgent,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  const line = `GET api.anthropic.com/api/oauth/usage → ${response.status} in ${Date.now() - started} ms`;
  if (response.ok) {
    log('info', line);
    return response.json();
  }
  const body = (await response.text().catch(() => '')).slice(0, MAX_ERROR_BODY);
  const summary = errorBodySummary(body);
  log('warn', summary ? `${line} (${summary})` : line);
  throw new UsageHttpError(response.status, parseRetryAfter(response.headers.get('retry-after')), body);
}
