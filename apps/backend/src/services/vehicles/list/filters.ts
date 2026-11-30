import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toPrismaWhere, toVehicleIdFilter } from '../../../lib/rbac/index.js';

export interface VehicleListFilters {
  search?: string;
  groupId?: string;
  driverId?: string;
  isActive?: boolean;
}

/**
 * The `where` for the fleet list, and the grant-limited id set beside it.
 *
 * A group filter covers the subtree, not the one level: choosing a region
 * has to bring the depots under it, or the fleet reads as half missing.
 * RBAC restricts grant-limited USERs to their accessible vehicle set.
 */
export async function buildVehicleWhere(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  filters: VehicleListFilters
): Promise<{ where: Record<string, unknown>; accessibleIds: string[] | null }> {
  const { search, groupId, driverId, isActive } = filters;
  const where: Record<string, unknown> = { organizationId };

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { plateNumber: { contains: search, mode: 'insensitive' } },
    ];
  }

  if (isActive !== undefined) where.archivedAt = isActive ? null : { not: null };

  // Grant, group subtree and driver meet in one scope: the list can only ever
  // show what the grant allows, narrowed by what was asked.
  const scope = await resolveVehicleScope(fastify, request, {
    groupIds: groupId ? [groupId] : null,
    driverId,
  });
  Object.assign(where, toPrismaWhere(scope));
  const accessibleIds = toVehicleIdFilter(scope);

  return { where, accessibleIds };
}
