// Error types shared by the HTTP client and the polling service. Pure module (no Electron),
// so the service can be unit-tested under plain Node.

export class UsageHttpError extends Error {
  override name = 'UsageHttpError';
  readonly status: number;
  /** Seconds to wait, from the Retry-After header, when present. */
  readonly retryAfterSec: number | null;
  /** The start of the response body: tells a refused token from a refused network (refusesToken). */
  readonly body: string;

  constructor(status: number, retryAfterSec: number | null, body = '') {
    super(`Usage API responded with HTTP ${status}`);
    this.status = status;
    this.retryAfterSec = retryAfterSec;
    this.body = body;
  }
}

/**
 * Whether the API refused the token itself — Claude Code's own rule (read in 2.1.332's code): every
 * 401, and a 403 only when Anthropic says the OAuth token was revoked, OAuth isn't allowed for the
 * organization, or calls it an authentication error. Any other 403 comes from the way there — a VPN
 * exit or region Anthropic doesn't serve, a proxy, a Cloudflare page — and the token is as good as it
 * was: on the owner's computer every account got one at the same moment when the VPN reconnected (D111).
 */
export function refusesToken(status: number, body: string): boolean {
  if (status === 401) return true;
  return status === 403 && /OAuth token has been revoked|OAuth authentication is currently not allowed|authentication_error/i.test(body);
}

/**
 * An error body in a few words for the log: the API's `error.type: message`, an HTML page's title,
 * or the first characters of anything else ('' for none). The log redacts it like every line.
 */
export function errorBodySummary(body: string, max = 120): string {
  const cut = (text: string) => {
    const line = text.replace(/\s+/g, ' ').trim();
    return line.length > max ? `${line.slice(0, max - 1)}…` : line;
  };
  try {
    const json: unknown = JSON.parse(body);
    const error = json && typeof json === 'object' ? (json as { error?: unknown }).error : undefined;
    if (error && typeof error === 'object') {
      const { type, message } = error as { type?: unknown; message?: unknown };
      const parts = [type, message].filter((part): part is string => typeof part === 'string' && part !== '');
      if (parts.length > 0) return cut(parts.join(': '));
    }
  } catch {
    // not JSON
  }
  if (/<html|<!doctype/i.test(body)) {
    const title = /<title[^>]*>([^<]*)<\/title>/i.exec(body)?.[1]?.trim();
    return title ? cut(`HTML page "${title}"`) : 'HTML page';
  }
  return cut(body);
}

export function parseRetryAfter(header: string | null, now = Date.now()): number | null {
  if (!header) return null;
  const seconds = Number(header);
  if (Number.isFinite(seconds)) return Math.max(0, Math.round(seconds));
  const date = Date.parse(header);
  return Number.isNaN(date) ? null : Math.max(0, Math.round((date - now) / 1000));
}
