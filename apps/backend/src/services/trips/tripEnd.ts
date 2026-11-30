import type { Activity, Prisma, PrismaClient } from '@prisma/client';

/**
 * A trip that has closed, in the shape alerts and webhooks have always been
 * given for `TRIP_END`. The trip is an `activity`; there is no event row behind
 * it, so `id` is the activity's and `source` says so.
 */
export interface TripEnd {
  id: string;
  source: 'activity';
  organizationId: string;
  vehicleId: string;
  type: 'TRIP_END';
  timestamp: Date;
  lat: number | null;
  lon: number | null;
  data: Record<string, unknown>;
}

type Db = Pick<PrismaClient, 'activity'> | Prisma.TransactionClient;

/** The closed trips among `ids`, as `TRIP_END` occurrences; what the detector noted is in `metrics`. */
export async function loadTripEnds(db: Db, ids: string[]): Promise<TripEnd[]> {
  if (ids.length === 0) return [];
  const rows = await db.activity.findMany({
    where: { id: { in: ids }, type: 'trip', end: { not: null } },
  });
  return rows.map(tripEndOf);
}

/** A closed trip activity as the `TRIP_END` it stands for; what the detector noted is in `metrics`. */
export function tripEndOf(row: Activity): TripEnd {
  const metrics = (row.metrics ?? {}) as Record<string, unknown>;
  const data: Record<string, unknown> = {
    endReason: metrics.endReason,
    duration: row.durationS ?? 0,
    distance: (row.distanceM ?? 0) / 1000,
    maxSpeed: row.maxSpeedKmh ?? 0,
    avgSpeed: metrics.avgSpeed ?? 0,
    avgMovingSpeed: metrics.avgMovingSpeed,
    pointCount: metrics.pointCount,
    endLat: row.endLat,
    endLon: row.endLon,
    startTimestamp: row.begin.toISOString(),
    ecoScore: metrics.ecoScore,
    ecoLevel: metrics.ecoLevel,
    privateUse: metrics.privateUse,
  };
  for (const key of Object.keys(data)) if (data[key] === undefined) delete data[key];
  return {
    id: row.id,
    source: 'activity' as const,
    organizationId: row.organizationId,
    vehicleId: row.vehicleId,
    type: 'TRIP_END' as const,
    timestamp: row.end as Date,
    lat: row.startLat,
    lon: row.startLon,
    data,
  };
}
