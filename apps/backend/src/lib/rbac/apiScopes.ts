import { type ApiScope, CONTROL_COMMAND_TYPES, hasScope } from '@routly/shared';
import type { FastifyRequest } from 'fastify';
import { badRequest, forbidden, serviceUnavailable } from '../../utils/httpErrors.js';

/**
 * Which scope a machine credential needs for a request.
 *
 * Decided from the method and the path, in one place, so a new route is
 * covered the moment it exists rather than when someone remembers to tag it.
 * The role guards still run afterwards and are unchanged: a scope narrows what
 * a key may do, it never lifts a request past the role behind it.
 *
 * Browser sessions carry no scopes and are not checked here at all.
 */

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/** Everything under these paths is organisation administration, reads included. */
const ADMIN_PREFIXES = ['/v1/admin'];

/**
 * Paths outside `/v1/admin` whose writes are administration: the role guard on
 * them is ADMIN, so a key changing them should have been trusted with `admin`.
 * Reads stay at `read`, because every member of the fleet may see them.
 * `/v1/device-types` is guarded by SUPER_ADMIN, stricter still: it is the
 * catalogue every organisation's devices are validated against. Device writes
 * set IMEIs, provider ids and sealed secrets. A recalculation replaces stored
 * events and trips for a period.
 *
 * Matched as whole path segments, so `/v1/devices` does not reach
 * `/v1/device-types` or any other lookalike.
 */
const ADMIN_WRITE_PREFIXES = [
  '/v1/analysis-profiles',
  '/v1/device-types',
  '/v1/devices',
  '/v1/trips/recalculations',
  '/v1/fuel/recalculations',
];

/**
 * Writes by method only: these POSTs compute something from fleet data and
 * change nothing, so a read-only key may make them. A report is the first
 * thing an agent with `read` asks for, and a job only ever runs a report.
 */
const READ_ONLY_POSTS = new Set(['/v1/reports/generate', '/v1/reports/export', '/v1/jobs']);

function underPrefix(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(`${prefix}/`);
}

/** Strips the query string; a scope decision is about the path alone. */
function pathOf(url: string): string {
  const query = url.indexOf('?');
  return query === -1 ? url : url.slice(0, query);
}

export function requiredScope(method: string, path: string): ApiScope {
  const clean = pathOf(path);
  const safe = SAFE_METHODS.has(method.toUpperCase());

  if (ADMIN_PREFIXES.some((prefix) => underPrefix(clean, prefix))) return 'admin';
  if (!safe && ADMIN_WRITE_PREFIXES.some((prefix) => underPrefix(clean, prefix))) return 'admin';
  if (method.toUpperCase() === 'POST' && READ_ONLY_POSTS.has(clean)) return 'read';
  // Tenant vehicle configuration follows groups: members read, managers write.
  if (underPrefix(clean, '/v1/custom-fields')) return safe ? 'read' : 'write';
  return safe ? 'read' : 'write';
}

/**
 * The path a scope decision is made on.
 *
 * The matched route pattern when there is one, because the router decodes and
 * normalises what it matches — `/v1/%61dmin/…` reaches the admin routes, and a
 * check on the raw URL would wave it through as an ordinary write. The raw URL
 * only for a request that matched nothing, which answers 404 either way.
 */
function scopePath(request: FastifyRequest): string {
  return request.routeOptions?.url ?? request.url;
}

/**
 * Refuses a machine credential that lacks the scope this request needs.
 * A no-op for a browser session, whose `scopes` is undefined.
 */
export function assertRequestScope(request: FastifyRequest): void {
  const granted = request.scopes;
  if (!granted) return;
  const needed = requiredScope(request.method, scopePath(request));
  assertScope(granted, needed);
}

/** 403 naming the missing scope, so the integrator knows what to ask for. */
function assertScope(granted: readonly string[], needed: ApiScope): void {
  if (!hasScope(granted, needed)) {
    forbidden(`This credential lacks the '${needed}' scope required for this request`);
  }
}

function isControlCommand(type: string): boolean {
  return (CONTROL_COMMAND_TYPES as readonly string[]).includes(type);
}

/**
 * The extra gates on sending a device command with a machine credential.
 *
 * Any command needs `commands` on top of `write`; one that changes what the
 * vehicle physically does needs `commands:control`. A control command must
 * also carry an `Idempotency-Key`: a script that retries after a timeout must
 * never send a second engine cut, and the idempotency layer can only make a
 * retry safe if the first attempt was named.
 *
 * Sessions skip all of this — a person clicking a button is gated by role and
 * by the confirmation the screen asks for.
 */
export function assertCommandScopes(request: FastifyRequest, type: string): void {
  const granted = request.scopes;
  if (!granted) return;

  const control = isControlCommand(type);
  assertScope(granted, control ? 'commands:control' : 'commands');

  if (control && !hasIdempotencyKey(request)) {
    badRequest(`${type} sent with an API credential requires an Idempotency-Key header`);
  }
  // The key is required so a retry cannot cut an engine twice. With the store
  // down it would be accepted and then ignored — the same retry would run
  // again — so the command waits for the store instead.
  if (control && request.idempotencyUnprotected) {
    serviceUnavailable(
      `${type} cannot be sent safely right now: Idempotency-Key replay protection is unavailable. Retry shortly with the same key.`
    );
  }
}

function hasIdempotencyKey(request: FastifyRequest): boolean {
  const value = request.headers['idempotency-key'];
  const key = Array.isArray(value) ? value[0] : value;
  return typeof key === 'string' && key.trim().length > 0;
}
