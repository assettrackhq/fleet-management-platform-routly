import type { Prisma, PrismaClient } from '@prisma/client';
import { updateTrip } from '../trip-detection/tripActivity.js';
import { TRIP_WHERE } from '../trips/tripShape.js';
import type { TripToGeocode } from './types.js';

export const ADDRESS_SELECT = {
  id: true,
  startLat: true,
  startLon: true,
  endLat: true,
  endLon: true,
  tripDetail: { select: { startAddress: true, endAddress: true } },
} as const;

const MISSING_ADDRESS_OR = [
  { tripDetail: { startAddress: null }, startLat: { not: null }, startLon: { not: null } },
  { tripDetail: { endAddress: null }, endLat: { not: null }, endLon: { not: null } },
];

type Row = {
  id: string;
  startLat: number | null;
  startLon: number | null;
  endLat: number | null;
  endLon: number | null;
  tripDetail: { startAddress: string | null; endAddress: string | null } | null;
};

export const toTrip = (row: Row): TripToGeocode =>
  ({
    id: row.id,
    startLat: row.startLat,
    startLon: row.startLon,
    endLat: row.endLat,
    endLon: row.endLon,
    startAddress: row.tripDetail?.startAddress ?? null,
    endAddress: row.tripDetail?.endAddress ?? null,
  }) as TripToGeocode;

/**
 * Find next trip needing geocoding.
 * Prioritizes recent trips (within window) over older backlog.
 */
export async function findNextTrip(
  prisma: PrismaClient,
  excludeIds: string[],
  recentWindowMinutes: number
): Promise<TripToGeocode | null> {
  const baseWhere = buildMissingAddressWhere(excludeIds);

  // Try recent trips first
  if (recentWindowMinutes > 0) {
    const since = new Date(Date.now() - recentWindowMinutes * 60 * 1000);
    const recent = await prisma.activity.findFirst({
      where: { ...baseWhere, createdAt: { gte: since } },
      select: ADDRESS_SELECT,
      orderBy: { createdAt: 'desc' },
    });
    if (recent) return toTrip(recent);
  }

  // Fall back to oldest ungeocoded trip
  const trip = await prisma.activity.findFirst({
    where: baseWhere,
    select: ADDRESS_SELECT,
    orderBy: { createdAt: 'asc' },
  });

  return trip ? toTrip(trip) : null;
}

/**
 * Count trips with missing addresses.
 */
export async function countMissingAddresses(prisma: PrismaClient): Promise<number> {
  return prisma.activity.count({
    where: { ...TRIP_WHERE, OR: MISSING_ADDRESS_OR },
  });
}

/**
 * Update trip with geocoded addresses.
 */
export async function updateTripAddresses(
  prisma: PrismaClient,
  tripId: string,
  addresses: { startAddress?: string; endAddress?: string }
): Promise<void> {
  await prisma.$transaction((tx) => updateTrip(tx, tripId, addresses));
}

function buildMissingAddressWhere(excludeIds: string[]): Prisma.ActivityWhereInput {
  return {
    ...TRIP_WHERE,
    OR: MISSING_ADDRESS_OR,
    ...(excludeIds.length > 0 ? { id: { notIn: excludeIds } } : {}),
  };
}
