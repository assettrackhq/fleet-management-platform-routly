import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { expandGroupDescendants, resolveVehicleScope } from '../../lib/rbac/index.js';
import type { tripNeighboursQuerySchema } from './schemas.js';

/** The filters a list request carries; paging does not change the set. */
type TripsQuery = z.output<typeof tripNeighboursQuerySchema>;

/**
 * The row filter for one logbook request.
 *
 * Organisation first, then the caller's grants, then whatever the page asked
 * for — each condition ANDs with the ones before it, so no filter can widen
 * the set a grant allows.
 *
 * `null` means the caller reaches none of the vehicles they asked about,
 * which is an empty page rather than an unfiltered one.
 */
export async function tripListWhere(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  query: TripsQuery
): Promise<Prisma.ActivityWhereInput | null> {
  const { vehicleId, vehicleIds, groupId, driverId, tripType, tripTypes, from, to, minDistance } =
    query;

  const where: Prisma.ActivityWhereInput = {
    // SECURITY: Always filter by organization to prevent cross-tenant access.
    // Both: the activity's own column is what `(organization_id, kind, began_at)`
    // serves, the vehicle's is the check the rest of the filter builds on.
    organizationId,
    Vehicle: { organizationId },
  };

  // RBAC: the effective vehicle filter, intersecting any requested vehicle
  // ids with the caller's accessible set.
  const requested =
    vehicleIds && vehicleIds.length > 0 ? vehicleIds : vehicleId ? [vehicleId] : null;
  const scope = await resolveVehicleScope(fastify, request, { vehicleIds: requested });
  if (scope.kind === 'none') return null;
  if (scope.kind === 'ids') where.vehicleId = { in: scope.ids };

  if (driverId) where.driverId = driverId;

  // A group names its whole subtree: picking a region has to bring the depots
  // under it, the same rule every other fleet filter follows. A relation
  // filter rather than a materialised list of the subtree's vehicle ids — the
  // group tree is small and depth-bounded, the vehicle list is not, and an
  // `IN` holding every vehicle of a region grows with the fleet. It ANDs with
  // the `vehicleId` scope above, so a group can only narrow a grant.
  if (groupId) {
    where.Vehicle = {
      organizationId,
      groupId: { in: await expandGroupDescendants(fastify, organizationId, [groupId]) },
    };
  }

  if (minDistance !== undefined) where.distanceM = { gte: minDistance * 1000 };

  if (tripTypes && tripTypes.length > 0) where.tripDetail = { tripType: { in: tripTypes } };
  else if (tripType) where.tripDetail = { tripType };

  if (from || to) {
    const begin: Prisma.DateTimeFilter = {};
    if (from) begin.gte = from;
    if (to) begin.lte = to;
    where.begin = begin;
  }

  return where;
}
