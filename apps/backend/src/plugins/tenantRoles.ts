import type { FastifyRequest } from 'fastify';
import { config } from '../config/env.js';

export const ADMIN_ROLES = ['ADMIN', 'SUPER_ADMIN'];
const MANAGER_ROLES = ['MANAGER', 'ADMIN', 'SUPER_ADMIN'];

/**
 * Whether the SKIP_ADMIN_CHECK dev bypass is active.
 *
 * SECURITY: fail-closed. The bypass is honored ONLY when NODE_ENV is EXPLICITLY
 * a dev/test env. Keying off `NODE_ENV !== 'production'` would open the admin
 * guard on staging or when NODE_ENV is unset/unknown (self-grants, SSRF-webhook
 * creation). Unset / 'staging' / any unknown value => bypass NEVER active.
 */
export function isAdminCheckBypassActive(): boolean {
  if (!config.SKIP_ADMIN_CHECK) return false;
  const nodeEnv = config.NODE_ENV;
  return nodeEnv === 'development' || nodeEnv === 'test';
}

/**
 * The `requireAdmin` test as a question rather than a gate, for a route
 * everyone may call whose some actions are admin-only: editing someone
 * else's note is refused, not the whole request.
 */
export function isAdminOrAbove(request: FastifyRequest): boolean {
  if (isAdminCheckBypassActive()) return true;

  const hasRole = request.role ? ADMIN_ROLES.includes(request.role) : false;
  const hasTokenRole = (request.user?.roles ?? []).some((r) =>
    ['admin', 'Admin', 'ADMIN'].includes(r)
  );
  return hasRole || hasTokenRole;
}

/**
 * The `requireManager` test as a question rather than a gate, for a route
 * everyone may call whose answer has a manager-only part (raw parameters, a
 * SIM number): that part is left out instead of the request refused.
 */
export function isManagerOrAbove(request: FastifyRequest): boolean {
  if (isAdminCheckBypassActive()) return true;

  const hasRole = request.role ? MANAGER_ROLES.includes(request.role) : false;
  const hasTokenRole = (request.user?.roles ?? []).some((r) =>
    ['manager', 'Manager', 'MANAGER', 'admin', 'Admin', 'ADMIN'].includes(r)
  );
  return hasRole || hasTokenRole;
}
