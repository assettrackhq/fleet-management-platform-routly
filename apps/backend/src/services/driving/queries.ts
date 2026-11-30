/**
 * The SQL behind `fetch.ts`: the two Activity reads, narrowed to the fields
 * scoring reads.
 *
 * Raw rather than `findMany` because the narrowing is inside `metrics`. A trip's
 * `metrics` carries its `route` polyline — kilobytes per row — and a month of a
 * fleet's trips loaded whole to read two numbers out of each was most of what
 * the summary spent its time on. `->>` hands back just the field, as text; the
 * number is parsed in `fetch.ts` exactly as it was when the JSON came whole.
 *
 * Filters that decide which rows a page holds — severity, tier, minimum value,
 * the cursor — are here too, so ORDER BY and LIMIT can be the database's: the
 * violation feed reads one page, not the period.
 */

import { Prisma } from '@prisma/client';

/** The driver filter's stand-in for "no driver": the summary's unassigned row id. */
export const UNASSIGNED_DRIVER = 'unassigned';

export interface ActivityScope {
  vehicleIds: string[];
  /** Real ids, plus `UNASSIGNED_DRIVER` for rows with no driver. */
  driverIds?: string[];
  from: Date;
  to: Date;
}

export interface ViolationFilter extends ActivityScope {
  criteria: string[];
  tiers?: number[];
  severity?: string[];
  minValue?: number;
  /** Strictly older than this `(begin, id)` — the feed's cursor. */
  before?: { begin: Date; id: string };
  newestFirst?: boolean;
  limit?: number;
}

export interface ViolationSqlRow {
  id: string;
  vehicleId: string;
  driverId: string | null;
  type: string;
  severity: string;
  begin: Date;
  end: Date | null;
  tier: string | null;
  weight: string | null;
  value: string | null;
  distance: string | null;
  duration: string | null;
  startLat: string | null;
  startLon: string | null;
  endLat: string | null;
  endLon: string | null;
  /** The logbook trip the violation began in, when one covers that moment. */
  tripId: string | null;
}

export interface TripSqlRow {
  vehicleId: string;
  driverId: string | null;
  begin: Date;
  distance: string | null;
  duration: string | null;
}

/**
 * What JavaScript's `Number()` accepts, near enough: a field that is not a
 * number reads as 0 in SQL as it does in `fetch.ts`, rather than failing the
 * cast and the whole query with it.
 */
const NUMERIC = '^[[:space:]]*[-+]?([0-9]+[.]?[0-9]*|[.][0-9]+)([eE][-+]?[0-9]+)?[[:space:]]*$';

function metricNumber(field: string): Prisma.Sql {
  return Prisma.sql`(CASE WHEN a.metrics ->> ${field} ~ ${NUMERIC}
    THEN (a.metrics ->> ${field})::float8 ELSE 0 END)`;
}

function scopeSql(scope: ActivityScope): Prisma.Sql[] {
  const parts = [
    Prisma.sql`a."vehicle_id" IN (${Prisma.join(scope.vehicleIds.map((id) => Prisma.sql`${id}::uuid`))})`,
    Prisma.sql`a."began_at" >= ${scope.from}`,
    Prisma.sql`a."began_at" < ${scope.to}`,
  ];
  if (scope.driverIds) {
    const real = scope.driverIds.filter((id) => id !== UNASSIGNED_DRIVER);
    const either: Prisma.Sql[] = [];
    if (real.length > 0)
      either.push(
        Prisma.sql`a."driver_id" IN (${Prisma.join(real.map((id) => Prisma.sql`${id}::uuid`))})`
      );
    if (real.length < scope.driverIds.length) either.push(Prisma.sql`a."driver_id" IS NULL`);
    parts.push(
      either.length > 0 ? Prisma.sql`(${Prisma.join(either, ' OR ')})` : Prisma.sql`FALSE`
    );
  }
  return parts;
}

function violationWhere(filter: ViolationFilter): Prisma.Sql[] {
  const where = [
    ...scopeSql(filter),
    Prisma.sql`a."kind" IN (${Prisma.join(filter.criteria)})`,
    // History before scoring was switched on: an interval the engine
    // closed without a scoring block carries no weight, and is not a violation
    // however its type reads — an old `speeding` row is not worth 0, it is
    // simply not counted.
    Prisma.sql`a.metrics ->> 'weight' IS NOT NULL`,
  ];
  if (filter.tiers) {
    where.push(
      filter.tiers.length > 0
        ? Prisma.sql`trunc(${metricNumber('tier')}) IN (${Prisma.join(filter.tiers)})`
        : Prisma.sql`FALSE`
    );
  }
  if (filter.severity) {
    where.push(
      filter.severity.length > 0
        ? Prisma.sql`a.severity::text IN (${Prisma.join(filter.severity)})`
        : Prisma.sql`FALSE`
    );
  }
  if (filter.minValue !== undefined) {
    where.push(Prisma.sql`${metricNumber('value')} >= ${filter.minValue}`);
  }
  // Native UUID ordering matches the canonical UUID strings in the cursor.
  if (filter.before) {
    where.push(Prisma.sql`(a."began_at" < ${filter.before.begin}
      OR (a."began_at" = ${filter.before.begin} AND a.id < ${filter.before.id}::uuid))`);
  }
  return where;
}

/** Exact match count for a filter: what the capped `LIMIT` fetch cannot say. */
export async function countViolations(
  prisma: Prisma.TransactionClient,
  filter: ViolationFilter
): Promise<number> {
  // The count is over the whole filter, never past a feed cursor.
  const rows = await prisma.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
    SELECT COUNT(*) AS count FROM "activity" a
    WHERE ${Prisma.join(violationWhere({ ...filter, before: undefined }), ' AND ')}
  `);
  return Number(rows[0]?.count ?? 0);
}

export async function queryViolations(
  prisma: Prisma.TransactionClient,
  filter: ViolationFilter
): Promise<ViolationSqlRow[]> {
  const where = violationWhere(filter);
  const order = filter.newestFirst
    ? Prisma.sql`a."began_at" DESC, a.id DESC`
    : Prisma.sql`a."began_at" ASC, a.id ASC`;
  const limit = filter.limit !== undefined ? Prisma.sql`LIMIT ${filter.limit}` : Prisma.empty;

  return prisma.$queryRaw<ViolationSqlRow[]>(Prisma.sql`
    SELECT a.id, a."vehicle_id" AS "vehicleId", a."driver_id" AS "driverId", a."kind" AS type, a.severity::text AS severity,
      a."began_at" AS begin, a."ended_at" AS "end",
      a.metrics ->> 'tier' AS tier, a.metrics ->> 'weight' AS weight,
      a.metrics ->> 'value' AS value, a.metrics ->> 'distance' AS distance,
      a.metrics ->> 'duration' AS duration,
      a.metrics ->> 'startLat' AS "startLat", a.metrics ->> 'startLon' AS "startLon",
      a.metrics ->> 'endLat' AS "endLat", a.metrics ->> 'endLon' AS "endLon",
      (SELECT t.id FROM "activity" t
        WHERE t."kind" = 'trip' AND t."vehicle_id" = a."vehicle_id" AND t."id" <> a."id"
          AND t."began_at" <= a."began_at" AND t."ended_at" >= a."began_at"
        ORDER BY t."began_at" DESC LIMIT 1) AS "tripId"
    FROM "activity" a
    WHERE ${Prisma.join(where, ' AND ')}
    ORDER BY ${order}
    ${limit}
  `);
}

/** Closed trips only: one still open at period end is not mileage yet (E13). */
export async function queryTrips(
  prisma: Prisma.TransactionClient,
  scope: ActivityScope
): Promise<TripSqlRow[]> {
  return prisma.$queryRaw<TripSqlRow[]>(Prisma.sql`
    SELECT a."vehicle_id" AS "vehicleId", a."driver_id" AS "driverId", a."began_at" AS begin,
      a.metrics ->> 'distance' AS distance, a.metrics ->> 'duration' AS duration
    FROM "activity" a
    WHERE ${Prisma.join([...scopeSql(scope), Prisma.sql`a."kind" = 'trip'`, Prisma.sql`a."ended_at" IS NOT NULL`], ' AND ')}
    ORDER BY a."began_at" ASC
  `);
}
