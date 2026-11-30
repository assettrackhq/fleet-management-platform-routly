import { Prisma, type PrismaClient } from '@prisma/client';

interface SummaryWindow {
  from: Date;
  to: Date;
  /** The vehicle, group, type, driver and distance fragments, already scoped to the caller. */
  filters: Prisma.Sql;
  orgFilter: Prisma.Sql;
}

type TripSummaryGroupBy = 'day' | 'week' | 'month';

export function tripSummaryTotals(
  prisma: PrismaClient,
  { from, to, filters, orgFilter }: SummaryWindow
) {
  return prisma.$queryRaw<
    {
      total_trips: bigint;
      total_distance: number | null;
      total_duration: number | null;
      business: bigint;
      personal: bigint;
      commute: bigint;
      unclassified: bigint;
    }[]
  >`
    SELECT
      COUNT(*) as total_trips,
      COALESCE(SUM(t."distance_m") / 1000.0, 0) as total_distance,
      COALESCE(SUM(t."duration_s"), 0) as total_duration,
      COUNT(*) FILTER (WHERE d."trip_type" = 'BUSINESS') as business,
      COUNT(*) FILTER (WHERE d."trip_type" = 'PERSONAL') as personal,
      COUNT(*) FILTER (WHERE d."trip_type" = 'COMMUTE') as commute,
      COUNT(*) FILTER (WHERE d."trip_type" = 'UNCLASSIFIED') as unclassified
    FROM "activity" t
    LEFT JOIN "trip_detail" d ON d."activity_id" = t."id"
    JOIN "vehicle" v ON t."vehicle_id" = v.id
    WHERE t."kind" = 'trip' AND t."ended_at" IS NOT NULL
      AND t."began_at" >= ${from}
      AND t."began_at" <= ${to}
      ${filters}
      ${orgFilter}
  `;
}

export function tripSummarySeries(
  prisma: PrismaClient,
  { from, to, filters, orgFilter }: SummaryWindow,
  groupBy: TripSummaryGroupBy
) {
  const groupByExpr = (() => {
    switch (groupBy) {
      case 'week':
        return Prisma.sql`DATE_TRUNC('week', t."began_at")`;
      case 'month':
        return Prisma.sql`DATE_TRUNC('month', t."began_at")`;
      default:
        return Prisma.sql`DATE_TRUNC('day', t."began_at")`;
    }
  })();

  return prisma.$queryRaw<
    {
      period: Date;
      total_trips: bigint;
      total_distance: number | null;
      total_duration: number | null;
      business: bigint;
      personal: bigint;
      commute: bigint;
      unclassified: bigint;
    }[]
  >`
    SELECT
      ${groupByExpr} as period,
      COUNT(*) as total_trips,
      COALESCE(SUM(t."distance_m") / 1000.0, 0) as total_distance,
      COALESCE(SUM(t."duration_s"), 0) as total_duration,
      COUNT(*) FILTER (WHERE d."trip_type" = 'BUSINESS') as business,
      COUNT(*) FILTER (WHERE d."trip_type" = 'PERSONAL') as personal,
      COUNT(*) FILTER (WHERE d."trip_type" = 'COMMUTE') as commute,
      COUNT(*) FILTER (WHERE d."trip_type" = 'UNCLASSIFIED') as unclassified
    FROM "activity" t
    LEFT JOIN "trip_detail" d ON d."activity_id" = t."id"
    JOIN "vehicle" v ON t."vehicle_id" = v.id
    WHERE t."kind" = 'trip' AND t."ended_at" IS NOT NULL
      AND t."began_at" >= ${from}
      AND t."began_at" <= ${to}
      ${filters}
      ${orgFilter}
    GROUP BY period
    ORDER BY period ASC
  `;
}
