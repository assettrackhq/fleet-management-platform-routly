import { Prisma, type PrismaClient } from '@prisma/client';

export async function getFuelEventCounts(
  prisma: PrismaClient,
  vehicleIds: string[],
  from: Date,
  to: Date
): Promise<{
  countsByVehicle: Map<string, { fill: number; drain: number; sudden: number }>;
}> {
  const countsByVehicle = new Map<string, { fill: number; drain: number; sudden: number }>();
  if (vehicleIds.length === 0) {
    return { countsByVehicle };
  }

  const rows = await prisma.event.groupBy({
    by: ['vehicleId', 'type'],
    where: {
      vehicleId: { in: vehicleIds },
      type: { in: ['FUEL_FILL', 'FUEL_DRAIN'] },
      timestamp: { gte: from, lte: to },
    },
    _count: { _all: true },
  });

  for (const row of rows) {
    const current = countsByVehicle.get(row.vehicleId) ?? { fill: 0, drain: 0, sudden: 0 };
    if (row.type === 'FUEL_FILL') current.fill = Number(row._count._all ?? 0);
    if (row.type === 'FUEL_DRAIN') current.drain = Number(row._count._all ?? 0);
    countsByVehicle.set(row.vehicleId, current);
  }

  const suddenRows = await prisma.$queryRaw<Array<{ vehicleId: string; sudden_count: bigint }>>`
    SELECT "vehicle_id" as "vehicleId", COUNT(*)::bigint as sudden_count
    FROM "event"
    WHERE type = 'FUEL_DRAIN'
      AND (data->>'drainType') = 'sudden'
      AND timestamp >= ${from}
      AND timestamp <= ${to}
      AND "vehicle_id" IN (${Prisma.join(vehicleIds.map((id) => Prisma.sql`${id}::uuid`))})
    GROUP BY "vehicle_id"
  `;

  for (const row of suddenRows) {
    const current = countsByVehicle.get(row.vehicleId) ?? { fill: 0, drain: 0, sudden: 0 };
    current.sudden = Number(row.sudden_count ?? 0);
    countsByVehicle.set(row.vehicleId, current);
  }

  return { countsByVehicle };
}

export async function getFuelEventCountsByBucket(
  prisma: PrismaClient,
  vehicleIds: string[],
  from: Date,
  to: Date,
  bucket: 'day' | 'week'
): Promise<Map<string, { fill: number; drain: number; sudden: number }>> {
  const map = new Map<string, { fill: number; drain: number; sudden: number }>();
  if (vehicleIds.length === 0) return map;

  const bucketExpr =
    bucket === 'week'
      ? Prisma.sql`date_trunc('week', e.timestamp AT TIME ZONE 'UTC')`
      : Prisma.sql`DATE(e.timestamp AT TIME ZONE 'UTC')`;

  const rows = await prisma.$queryRaw<
    Array<{
      bucket: Date;
      fill_count: bigint;
      drain_count: bigint;
      sudden_count: bigint;
    }>
  >`
    SELECT
      ${bucketExpr} as bucket,
      COUNT(*) FILTER (WHERE e.type = 'FUEL_FILL') as fill_count,
      COUNT(*) FILTER (WHERE e.type = 'FUEL_DRAIN') as drain_count,
      COUNT(*) FILTER (WHERE e.type = 'FUEL_DRAIN' AND (e.data->>'drainType') = 'sudden') as sudden_count
    FROM "event" e
    WHERE e."vehicle_id" IN (${Prisma.join(vehicleIds.map((id) => Prisma.sql`${id}::uuid`))})
      AND e.timestamp >= ${from}
      AND e.timestamp <= ${to}
      AND e.type IN ('FUEL_FILL', 'FUEL_DRAIN')
    GROUP BY bucket
    ORDER BY bucket ASC
  `;

  for (const row of rows) {
    const bucketDate = row.bucket instanceof Date ? row.bucket : new Date(row.bucket);
    const key = bucketDate.toISOString().slice(0, 10);
    map.set(key, {
      fill: Number(row.fill_count ?? 0),
      drain: Number(row.drain_count ?? 0),
      sudden: Number(row.sudden_count ?? 0),
    });
  }
  return map;
}
