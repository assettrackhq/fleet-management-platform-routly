import type { FastifyInstance, FastifyRequest } from 'fastify';
import { isUnrestrictedRole } from './accessCore.js';
import { getAccessibleGroupIds } from './accessGroups.js';
import { getAccessibleVehicleIds } from './accessVehicles.js';

/**
 * Granular RBAC access-control primitives.
 *
 * Role hierarchy: USER < MANAGER < ADMIN < SUPER_ADMIN.
 *
 * Visibility model:
 * - ADMIN / SUPER_ADMIN / MANAGER are NEVER restricted — they see all org
 *   resources (`getAccessibleVehicleIds` returns `null` = "ALL").
 * - A USER with ZERO grants sees NOTHING (returns `[]`). Access is granted, not
 *   assumed: a person who has been given nothing has been given nothing.
 *   Returning `null` — full organisation — would let every account that is
 *   created and then left unconfigured see the entire fleet, and the failure
 *   would be silent because it looks exactly like working software.
 * - A USER with >= 1 grant (vehicle or group) is restricted to:
 *     granted vehicleIds  ∪  vehicles whose groupId is in
 *     (granted groups + their descendant groups, depth-limited).
 *   For these users a concrete `string[]` (possibly empty) is returned.
 *
 * Everything is org-scoped: only resources inside the caller's organization
 * are ever considered, so grants can never leak across tenants.
 */

export {
  type AccessDb,
  type AccessSubject,
  UNRESTRICTED_ROLES,
  ungrantedUsersSeeWholeOrganisation,
} from './accessCore.js';
export { expandGroupDescendants, getAccessibleGroupIds } from './accessGroups.js';
export { getAccessibleVehicleIds } from './accessVehicles.js';

/**
 * Whether the caller may access a specific vehicle.
 *
 * True when the accessible set is `null` (unrestricted / no grants) OR includes
 * the id — AND the vehicle actually belongs to the caller's organization.
 */
export async function canAccessVehicle(
  fastify: FastifyInstance,
  request: FastifyRequest,
  vehicleId: string
): Promise<boolean> {
  const organizationId = request.organizationId;
  if (organizationId) {
    const vehicle = await fastify.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: { organizationId: true },
    });
    if (!vehicle || vehicle.organizationId !== organizationId) return false;
  }

  const accessible = await getAccessibleVehicleIds(fastify, request);
  if (accessible === null) return true;
  return accessible.includes(vehicleId);
}

/**
 * Whether the caller may access a specific group.
 *
 * True when the accessible group set is `null` (unrestricted / no grants) OR
 * includes the id — AND the group belongs to the caller's organization.
 */
export async function canAccessGroup(
  fastify: FastifyInstance,
  request: FastifyRequest,
  groupId: string
): Promise<boolean> {
  const organizationId = request.organizationId;
  if (organizationId) {
    const group = await fastify.prisma.group.findUnique({
      where: { id: groupId },
      select: { organizationId: true },
    });
    if (!group || group.organizationId !== organizationId) return false;
  }

  const accessible = await getAccessibleGroupIds(fastify, request);
  if (accessible === null) return true;
  return accessible.includes(groupId);
}

/**
 * Whether the caller's visibility is limited by grants — any USER, since
 * holding none means seeing none. Used to decide whether to auto-grant a newly
 * created vehicle to its creator, which matters more under deny-by-default: a
 * USER who creates a vehicle and is not granted it cannot see what they just
 * made.
 */
export async function isGrantRestrictedUser(
  fastify: FastifyInstance,
  request: FastifyRequest
): Promise<boolean> {
  if (isUnrestrictedRole(request.role)) return false;
  const accessible = await getAccessibleVehicleIds(fastify, request);
  return accessible !== null;
}
