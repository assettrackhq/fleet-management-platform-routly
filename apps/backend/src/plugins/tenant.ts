import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { forbidden, unauthorized } from '../utils/httpErrors.js';
import {
  ADMIN_ROLES,
  isAdminCheckBypassActive,
  isAdminOrAbove,
  isManagerOrAbove,
} from './tenantRoles.js';

export { isAdminCheckBypassActive, isAdminOrAbove, isManagerOrAbove };

/**
 * The organisation on the request, if there is one.
 *
 * Route handlers want `requireOrganizationId` instead — see below for why. This
 * is the raw read, for the places that genuinely have to cope with its absence:
 * the Fastify decorator, and cache invalidation, where a missing organisation
 * means "drop every tenant's pages", which errs the safe way.
 */
function getOrganizationId(request: FastifyRequest): string | undefined {
  return request.organizationId;
}

/**
 * The organisation, or a 401. This is what a route handler wants.
 *
 * `undefined` is not fine just because the value only ever lands in a Prisma
 * `where`, as if an absent clause were still an absent clause: Prisma drops an
 * `undefined` field from the filter, so `where: { organizationId }` with
 * nothing in it does not match nothing — it matches every tenant. The same goes
 * for the `...(organizationId ? { organizationId } : {})` spelling.
 *
 * Nothing leaks today: `plugins/auth.ts` answers 401 to a signed-in user with
 * no organisation, so every `/v1` handler already has one. But tolerating
 * `undefined` would make the scoping depend on a guarantee two files away, and
 * each copy of the pattern would be an invitation to paste it somewhere that
 * guarantee does not hold. This
 * throws instead, which is the same 401 one layer earlier and a `string` rather
 * than `string | undefined` for the query to be built from.
 */
export function requireOrganizationId(request: FastifyRequest): string {
  const organizationId = request.organizationId;
  if (!organizationId) {
    unauthorized('User not authenticated or not assigned to an organization');
  }
  return organizationId;
}

/**
 * PreHandler that requires organizationId to be present
 * Returns 401 if user is not properly authenticated with tenant context
 */
export async function requireTenant(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  if (!request.organizationId) {
    unauthorized('User not authenticated or not assigned to an organization');
  }
}

/**
 * PreHandler that requires ADMIN or SUPER_ADMIN role
 * Returns 403 Forbidden if user does not have admin role
 */
export async function requireAdmin(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  // SECURITY: Only allow SKIP_ADMIN_CHECK in an explicit dev/test environment.
  if (isAdminCheckBypassActive()) {
    return;
  }

  const user = request.user;
  if (!user && !request.role) {
    unauthorized('Authentication required');
  }

  const permissions = user?.permissions ?? [];
  const roles = user?.roles ?? [];

  const hasRole = request.role ? ADMIN_ROLES.includes(request.role) : false;
  const hasPermission = permissions.includes('admin:events');
  const hasTokenRole =
    roles.includes('admin') || roles.includes('Admin') || roles.includes('ADMIN');

  if (!hasRole && !hasPermission && !hasTokenRole) {
    forbidden('Admin access required');
  }
}

/**
 * PreHandler that requires MANAGER, ADMIN or SUPER_ADMIN role.
 * Managers have full org visibility (like admins) but limited mutation
 * authority. Returns 403 Forbidden otherwise.
 */
export async function requireManager(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  // SECURITY: Only allow SKIP_ADMIN_CHECK in an explicit dev/test environment.
  if (isAdminCheckBypassActive()) return;

  if (!request.user && !request.role) {
    unauthorized('Authentication required');
  }

  if (!isManagerOrAbove(request)) {
    forbidden('Manager access required');
  }
}

/**
 * PreHandler that requires SUPER_ADMIN role
 * Returns 403 Forbidden if user does not have super admin role
 */
async function requireSuperAdmin(request: FastifyRequest, _reply: FastifyReply): Promise<void> {
  if (request.role !== 'SUPER_ADMIN') {
    forbidden('Super admin access required');
  }
}

/** Everything that changes something. `GET` and `HEAD` are what is left. */
const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

/**
 * Reading is for anyone in the organisation; changing it is for a manager.
 *
 * Registered on a whole router rather than route by route, and that is the
 * point. Route-by-route is what the fleet routers were doing and it had been
 * forgotten in five places: creating a vehicle, a driver, a zone, a zone group
 * or a group needed nothing beyond `requireTenant` — being signed in. A user
 * deliberately restricted to two vehicles could add a third to the fleet.
 *
 * A hook that reads the method cannot be forgotten by the next route added to
 * the router, which is the failure this is actually guarding against.
 *
 * Access to the particular object is a separate question, still answered where
 * it was: `canAccessVehicle` and its siblings run inside the handlers. This
 * only decides whether the caller may change anything at all.
 */
export async function requireManagerForWrites(
  request: FastifyRequest,
  reply: FastifyReply
): Promise<void> {
  if (!WRITE_METHODS.has(request.method)) return;
  await requireManager(request, reply);
}

/**
 * Tenant plugin for multi-tenancy support
 * Provides utilities for organization-scoped operations
 */
async function tenantPlugin(fastify: FastifyInstance) {
  // Decorate with helper functions
  fastify.decorate('requireTenant', requireTenant);
  fastify.decorate('requireAdmin', requireAdmin);
  fastify.decorate('requireManager', requireManager);
  fastify.decorate('requireManagerForWrites', requireManagerForWrites);
  fastify.decorate('requireSuperAdmin', requireSuperAdmin);
  fastify.decorate('getOrganizationId', getOrganizationId);

  fastify.log.info('Tenant plugin initialized');
}

export default fp(tenantPlugin, {
  name: 'tenant',
  dependencies: ['auth'],
  fastify: '5.x',
});

// Type augmentation for Fastify
declare module 'fastify' {
  interface FastifyInstance {
    requireTenant: typeof requireTenant;
    requireAdmin: typeof requireAdmin;
    requireManager: typeof requireManager;
    requireManagerForWrites: typeof requireManagerForWrites;
    requireSuperAdmin: typeof requireSuperAdmin;
    getOrganizationId: typeof getOrganizationId;
  }
}
