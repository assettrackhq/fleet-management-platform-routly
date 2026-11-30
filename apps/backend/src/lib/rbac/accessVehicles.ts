import {
  type AccessDb,
  type AccessSubject,
  isUnrestrictedRole,
  type RbacRequest,
  VEHICLE_IDS_CACHE,
} from './accessCore.js';
import { getAccessibleGroupIds } from './accessGroups.js';

/**
 * Resolve the set of vehicle ids a user can access.
 *
 * Returns `null` (= ALL, no restriction) for unrestricted roles. Returns a
 * concrete `string[]` for a USER: granted vehicleIds ∪ vehicles in accessible
 * groups, and `[]` when they hold no grants.
 *
 * Cached on the request to avoid recomputation within a single request.
 */
export async function getAccessibleVehicleIds(
  fastify: AccessDb,
  request: AccessSubject
): Promise<string[] | null> {
  const req = request as RbacRequest;
  if (req[VEHICLE_IDS_CACHE]) return req[VEHICLE_IDS_CACHE]!.value;

  const value = await computeAccessibleVehicleIds(fastify, request);
  req[VEHICLE_IDS_CACHE] = { value };
  return value;
}

async function computeAccessibleVehicleIds(
  fastify: AccessDb,
  request: AccessSubject
): Promise<string[] | null> {
  if (isUnrestrictedRole(request.role)) return null;

  const organizationId = request.organizationId;
  const userId = request.userId;
  if (!organizationId || !userId) return null;

  const [vehicleGrants, accessibleGroupIds] = await Promise.all([
    fastify.prisma.userVehicleGrant.findMany({
      where: { userId, organizationId },
      select: { vehicleId: true },
    }),
    getAccessibleGroupIds(fastify, request),
  ]);

  // `null` here means unrestricted — an unrestricted role, or the migration
  // escape hatch. An empty array means restricted with no accessible groups,
  // which is not the same thing and must not collapse into it.
  if (accessibleGroupIds === null) return null;

  const grantedVehicleIds = vehicleGrants.map((g) => g.vehicleId);
  const vehicleIds = new Set<string>();

  // Vehicles directly granted (org-scoped guard).
  if (grantedVehicleIds.length > 0) {
    const directVehicles = await fastify.prisma.vehicle.findMany({
      where: { id: { in: grantedVehicleIds }, organizationId },
      select: { id: true },
    });
    for (const v of directVehicles) vehicleIds.add(v.id);
  }

  // Vehicles belonging to accessible groups.
  if (accessibleGroupIds && accessibleGroupIds.length > 0) {
    const groupVehicles = await fastify.prisma.vehicle.findMany({
      where: { organizationId, groupId: { in: accessibleGroupIds } },
      select: { id: true },
    });
    for (const v of groupVehicles) vehicleIds.add(v.id);
  }

  return [...vehicleIds];
}
