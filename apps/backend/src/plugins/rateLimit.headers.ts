import type { FastifyReply } from 'fastify';
import { rateLimitPolicy } from './rateLimit.key.js';

const UNIT_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  sec: 1000,
  second: 1000,
  m: 60_000,
  min: 60_000,
  minute: 60_000,
  h: 3_600_000,
  hour: 3_600_000,
};

/**
 * `'1 minute'`, `'30s'`, `'60000'` → milliseconds; undefined if unrecognised,
 * in which case the limiter parses the string itself and the policy header
 * goes out without its window.
 */
export function parseWindow(value: string): number | undefined {
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) return Number(trimmed);
  const match = /^(\d+(?:\.\d+)?)\s*([a-z]+)$/i.exec(trimmed);
  if (!match) return undefined;
  const unit = match[2].toLowerCase();
  const ms = UNIT_MS[unit] ?? UNIT_MS[unit.replace(/s$/, '')];
  return ms ? Number(match[1]) * ms : undefined;
}

/**
 * The IETF headers (draft-ietf-httpapi-ratelimit-headers) beside the
 * `x-ratelimit-*` ones existing clients read: `RateLimit-Policy` names the
 * budget and its size, `RateLimit` says what is left of it and when it resets.
 * An agent can pace itself from these instead of finding the wall by hitting
 * it. Derived from the `x-` headers the limiter has just set, so the two sets
 * cannot disagree; nothing is emitted where the limiter did not run.
 */
export function ietfRateLimitHeaders(
  url: string,
  reply: Pick<FastifyReply, 'getHeader'>,
  windowSeconds: number | undefined
): Record<string, string> | null {
  const limit = reply.getHeader('x-ratelimit-limit');
  const remaining = reply.getHeader('x-ratelimit-remaining');
  if (limit === undefined || remaining === undefined) return null;
  const reset = reply.getHeader('x-ratelimit-reset');
  const name = `"${rateLimitPolicy(url)}"`;
  return {
    'ratelimit-policy': `${name};q=${limit}${windowSeconds ? `;w=${windowSeconds}` : ''}`,
    ratelimit: `${name};r=${remaining}${reset !== undefined ? `;t=${reset}` : ''}`,
  };
}
