import { Prisma, type PrismaClient } from '@prisma/client';
import type { ActivityFilter, METRIC_OPERATORS } from './filter.js';

export interface ActivitySummaryRow {
  type: string;
  count: number;
  totalSeconds: number;
  open: number;
}

const OPERATORS: Record<(typeof METRIC_OPERATORS)[number], string> = {
  gt: '>',
  gte: '>=',
  lt: '<',
  lte: '<=',
  eq: '=',
};

/**
 * The conditions `buildWhere` expresses as a Prisma `where`, as SQL.
 *
 * Duration is a difference between two columns, which `groupBy` cannot sum, so
 * the summary aggregates in SQL instead of reading every row into the process.
 * The two translations have to agree; `activities.test.ts` runs both over the
 * same filters and compares them.
 *
 * `vehicleIds` is the result of `scopedVehicleIds`: null when nothing narrows
 * the organisation's vehicles.
 */
function conditions(
  organizationId: string,
  query: ActivityFilter,
  vehicleIds: string[] | null
): Prisma.Sql[] {
  const sql: Prisma.Sql[] = [
    Prisma.sql`v."organization_id" = ${organizationId}::uuid`,
    ...(query.driverId ? [Prisma.sql`a."driver_id" = ${query.driverId}::uuid`] : []),
    ...(query.types?.length ? [Prisma.sql`a."kind" IN (${Prisma.join(query.types)})`] : []),
    ...(query.severity ? [Prisma.sql`a."severity" = ${query.severity}::"Severity"`] : []),
    ...(query.active === undefined
      ? []
      : [query.active ? Prisma.sql`a."ended_at" IS NULL` : Prisma.sql`a."ended_at" IS NOT NULL`]),
  ];

  if (query.geofenceId) {
    sql.push(Prisma.sql`a."metrics" #> ARRAY['geofenceId'] = to_jsonb(${query.geofenceId}::text)`);
  }
  for (const { name, op, value } of query.metric ?? []) {
    sql.push(
      Prisma.sql`a."metrics" #> ARRAY[${name}] ${Prisma.raw(OPERATORS[op])} to_jsonb(${value}::float8)`
    );
  }

  if (query.to) sql.push(Prisma.sql`a."began_at" <= ${query.to}`);
  if (query.from && query.active === undefined) {
    sql.push(Prisma.sql`(a."ended_at" IS NULL OR a."ended_at" >= ${query.from})`);
  } else if (query.from && query.active === false) {
    sql.push(Prisma.sql`a."ended_at" >= ${query.from}`);
  }
  if (vehicleIds !== null)
    sql.push(
      Prisma.sql`a."vehicle_id" IN (${Prisma.join(vehicleIds.map((id) => Prisma.sql`${id}::uuid`))})`
    );
  return sql;
}

/**
 * Count, closed-interval seconds and open count per type, in one query.
 *
 * Each closed interval is rounded to whole seconds before it is added, as the
 * response has always been; summing first and rounding once would drift by up
 * to half a second per row. An open interval has no length yet and counts as
 * open, not as zero.
 */
export async function summarizeActivities(
  prisma: PrismaClient,
  organizationId: string,
  query: ActivityFilter,
  vehicleIds: string[] | null
): Promise<ActivitySummaryRow[]> {
  // An empty grant matches nothing; `IN ()` is not valid SQL.
  if (vehicleIds !== null && vehicleIds.length === 0) return [];

  const rows = await prisma.$queryRaw<
    { type: string; count: bigint; totalSeconds: bigint | null; open: bigint }[]
  >`
    SELECT a."kind" AS "type",
           count(*) AS "count",
           coalesce(sum(round(extract(epoch FROM a."ended_at" - a."began_at"))) FILTER (WHERE a."ended_at" IS NOT NULL), 0) AS "totalSeconds",
           count(*) FILTER (WHERE a."ended_at" IS NULL) AS "open"
    FROM "activity" a
    JOIN "vehicle" v ON v."id" = a."vehicle_id"
    WHERE ${Prisma.join(conditions(organizationId, query, vehicleIds), ' AND ')}
    GROUP BY a."kind"
    ORDER BY count(*) DESC, a."kind"`;

  return rows.map((row) => ({
    type: row.type,
    count: Number(row.count),
    totalSeconds: Number(row.totalSeconds ?? 0),
    open: Number(row.open),
  }));
}
