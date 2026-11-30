import { Prisma, type PrismaClient } from '@prisma/client';
import type { FuelIdentBucket } from 'fleet-telematics-store';
import { coerceRow, normalizeIdentList } from './shared.js';
import { windowStart } from './stats.js';

/**
 * Each device's fuel readings per day or week, from `telemetry_hourly`, as the
 * ClickHouse store reads its own: a bucket is the sum of its hours, and one with
 * no fuel reading is left out. Litres burnt are `fuelConsumed`'s job.
 *
 * NOTE: ClickHouse `toStartOfWeek` starts weeks on Sunday, Postgres
 * `date_trunc('week', …)` on Monday. Weekly buckets can therefore land on a
 * different day between backends; daily buckets are identical.
 */
export async function queryFuelBucketsPg(
  prisma: PrismaClient,
  idents: string[],
  from: Date,
  to: Date,
  bucket: 'day' | 'week'
): Promise<FuelIdentBucket[]> {
  const clean = normalizeIdentList(idents);
  if (clean.length === 0) return [];

  const unit = Prisma.raw(bucket === 'week' ? "'week'" : "'day'");
  const rows = await prisma.$queryRaw<FuelIdentBucket[]>`
    SELECT
      ident,
      to_char(date_trunc(${unit}, hour AT TIME ZONE 'UTC'), 'YYYY-MM-DD') AS bucket,
      (array_agg(first_fuel ORDER BY first_fuel_at ASC) FILTER (WHERE first_fuel_at IS NOT NULL))[1] AS first_fuel,
      (array_agg(last_fuel ORDER BY last_fuel_at DESC) FILTER (WHERE last_fuel_at IS NOT NULL))[1] AS last_fuel,
      coalesce(max(max_mileage) - min(min_mileage), 0) AS distance,
      sum(fuel_sum) / sum(fuel_points) AS avg_fuel,
      sum(fuel_points)::bigint AS fuel_points
    FROM telemetry_hourly
    WHERE ident IN (${Prisma.join(clean)})
      AND hour >= ${windowStart(from)} AND hour <= ${to}
    GROUP BY ident, bucket
    HAVING sum(fuel_points) > 0
    ORDER BY ident, bucket ASC
  `;

  return rows.map((row) => ({ ...coerceRow(row), bucket: row.bucket }));
}
