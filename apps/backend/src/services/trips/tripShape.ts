import type { Prisma } from '@prisma/client';

/**
 * A trip is an `activity` of kind `trip` with a `trip_detail` (#488). The API
 * and the screens still speak in trips (`startTime`, `distance` in km, `duration`
 * in seconds …), so rows are read from `activity` and flattened here, once.
 *
 * A trip is closed by definition: an activity that has not ended is a journey
 * under way, not yet a row of the logbook.
 */
export const TRIP_WHERE = { type: 'trip', end: { not: null } } satisfies Prisma.ActivityWhereInput;

export const TRIP_DETAIL = { tripDetail: true } satisfies Prisma.ActivityInclude;

type TripActivity = Prisma.ActivityGetPayload<{ include: typeof TRIP_DETAIL }>;

/** Average speed in km/h from the distance and the time it took. */
function averageSpeedKmh(distanceM: number | null, durationS: number | null): number {
  if (!distanceM || !durationS) return 0;
  return distanceM / 1000 / (durationS / 3600);
}

/** Litres per 100 km, or null without fuel or distance. */
function fuelEconomy(fuelUsedL: number | null, distanceM: number | null): number | null {
  if (fuelUsedL == null || !distanceM) return null;
  return (fuelUsedL / (distanceM / 1000)) * 100;
}

type Related<Row> = {
  [K in ('Vehicle' | 'Driver') & keyof Row]: Row[K];
} & ('expenses' extends keyof Row ? { TripExpense: Row['expenses'] } : unknown) &
  ('_count' extends keyof Row
    ? { _count: { TripExpense: Row['_count'] extends { expenses: infer N } ? N : never } }
    : unknown);

export type FlatTrip<Row extends TripActivity = TripActivity> = ReturnType<typeof flatten> &
  Related<Row>;

function flatten(row: TripActivity) {
  const detail = row.tripDetail;
  return {
    id: row.id,
    organizationId: row.organizationId,
    vehicleId: row.vehicleId,
    driverId: row.driverId,
    startTime: row.begin,
    endTime: row.end as Date,
    distance: (row.distanceM ?? 0) / 1000,
    duration: row.durationS ?? 0,
    maxSpeed: row.maxSpeedKmh ?? 0,
    avgSpeed: averageSpeedKmh(row.distanceM, row.durationS),
    fuelUsed: row.fuelUsedL,
    fuelEconomy: fuelEconomy(row.fuelUsedL, row.distanceM),
    startLat: row.startLat,
    startLon: row.startLon,
    endLat: row.endLat,
    endLon: row.endLon,
    startAddress: detail?.startAddress ?? null,
    endAddress: detail?.endAddress ?? null,
    driverOverridden: detail?.driverOverridden ?? false,
    autoClassified: detail?.autoClassified ?? false,
    tags: detail?.tags ?? [],
    purpose: detail?.purpose ?? null,
    customerId: detail?.customerId ?? null,
    projectId: detail?.projectId ?? null,
    mileageRate: detail?.mileageRate ?? null,
    tripCategory: detail?.tripCategory ?? null,
    tripType: detail?.tripType ?? ('UNCLASSIFIED' as const),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

/** The trip a row of `activity` + `trip_detail` stands for, relations carried across. */
export function flattenTrip<Row extends TripActivity>(row: Row): FlatTrip<Row> {
  const {
    tripDetail: _detail,
    expenses,
    _count,
    ...relations
  } = row as Row & {
    expenses?: unknown;
    _count?: { expenses: number };
  };
  return {
    ...relations,
    ...flatten(row),
    ...(expenses === undefined ? {} : { TripExpense: expenses }),
    ...(_count === undefined ? {} : { _count: { TripExpense: _count.expenses } }),
  } as unknown as FlatTrip<Row>;
}
