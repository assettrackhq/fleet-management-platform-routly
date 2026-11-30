import type { Prisma, PrismaClient } from '@prisma/client';
import { ADDRESS_SELECT, toTrip } from '../geocoding/queries.js';
import { updateTrip } from '../trip-detection/tripActivity.js';
import { TRIP_WHERE } from './tripShape.js';

export async function findTripForGeocoding(
  prisma: PrismaClient,
  id: string,
  organizationId: string
) {
  const row = await prisma.activity.findFirst({
    where: { ...TRIP_WHERE, id, Vehicle: { organizationId } },
    select: { ...ADDRESS_SELECT, vehicleId: true },
  });
  return row ? { ...toTrip(row), vehicleId: row.vehicleId } : null;
}

/**
 * Newest trips with a coordinate and no address for it, in the organisation.
 * `accessibleIds` is the caller's vehicle grant, `null` when ungranted.
 */
export async function findTripsMissingAddresses(
  prisma: PrismaClient,
  filter: {
    organizationId: string;
    tripIds: string[] | undefined;
    accessibleIds: string[] | null;
    limit: number;
  }
) {
  const where: Prisma.ActivityWhereInput = {
    ...TRIP_WHERE,
    OR: [
      { tripDetail: { startAddress: null }, startLat: { not: null }, startLon: { not: null } },
      { tripDetail: { endAddress: null }, endLat: { not: null }, endLon: { not: null } },
    ],
    // SECURITY: scope to the caller's organization (via vehicle relation).
    Vehicle: { organizationId: filter.organizationId },
  };
  if (filter.tripIds && filter.tripIds.length > 0) where.id = { in: filter.tripIds };
  if (filter.accessibleIds !== null) where.vehicleId = { in: filter.accessibleIds };

  const rows = await prisma.activity.findMany({
    where,
    select: ADDRESS_SELECT,
    take: filter.limit,
    orderBy: { begin: 'desc' },
  });
  return rows.map(toTrip);
}

export function saveTripAddresses(
  prisma: PrismaClient,
  id: string,
  updates: { startAddress?: string; endAddress?: string }
) {
  return prisma.$transaction((tx) => updateTrip(tx, id, updates));
}
