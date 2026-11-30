import { createHash } from 'node:crypto';
import type { FastifyRequest } from 'fastify';
import { readApiKeyHeader } from '../services/apiKeys/index.js';

type KeyedRequest = Pick<FastifyRequest, 'url' | 'ip' | 'headers'>;

export function isWebhookPath(url: string): boolean {
  return url.startsWith('/webhook');
}

export function isAdminPath(url: string): boolean {
  return url.includes('/admin/');
}

export function isExcludedPath(url: string): boolean {
  const path = url.split('?')[0];
  return path.startsWith('/health') || path.startsWith('/docs');
}

/** Short, one-way, stable: a credential's bucket name, never the credential. */
function digest(value: string): string {
  return createHash('sha256').update(value).digest('base64url').slice(0, 22);
}

/**
 * Who this request is charged to.
 *
 * It is not the IP alone, which charges an entire office to one bucket:
 * a company behind one NAT would share 100 requests a minute between everybody,
 * and the fleet screen alone polls several times a minute per open tab. Ten
 * people at work would be enough to start returning 429s to all of them.
 *
 * The credential is what identifies a caller, and it is on the request before
 * authentication has run — a hash of it, never the token itself, which must not
 * end up in a Redis key, a log line or a metric label. An API key comes first,
 * in either header it may travel in (`X-API-Key` must be checked too: missed,
 * it falls through to the IP, so every integration behind one egress shares a
 * bucket);
 * then any other bearer token, which is a session or an OAuth access token;
 * then the session cookie. Requests with none still fall back to the IP, and
 * anonymous floods are nginx's job: the app cannot tell a fresh forged token
 * from a real one without doing the work.
 */
function credentialKey(request: KeyedRequest): string | null {
  const apiKey = readApiKeyHeader(request);
  if (apiKey) return `k:${digest(apiKey)}`;

  const header = request.headers.authorization;
  const bearer = header?.startsWith('Bearer ') ? header.slice(7).trim() : null;
  if (bearer) return `s:${digest(bearer)}`;

  const cookie = request.headers.cookie;
  return cookie ? `s:${digest(cookie)}` : null;
}

/** The bucket a request is counted against. */
export function buildRateLimitKey(request: KeyedRequest): string {
  // Separate namespaces for API, webhook, and admin
  const prefix = rateLimitPolicy(request.url);
  // Webhooks arrive from a provider with no session; they stay keyed by IP.
  const credential = prefix === 'webhook' ? null : credentialKey(request);
  return credential ? `${prefix}:${credential}` : `${prefix}:ip:${request.ip}`;
}

/** The named budget a URL draws on, as `RateLimit-Policy` names it. */
export function rateLimitPolicy(url: string): 'api' | 'admin' | 'webhook' {
  if (isWebhookPath(url)) return 'webhook';
  if (isAdminPath(url)) return 'admin';
  return 'api';
}
