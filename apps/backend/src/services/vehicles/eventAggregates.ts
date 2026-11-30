import type { FastifyInstance } from 'fastify';

export type EventAggregate = {
  trips: number;
  distance: number;
  speedingCount: number;
  harshCount: number;
  idleMinutes: number;
};

export const createEmptyAggregate = (): EventAggregate => ({
  trips: 0,
  distance: 0,
  speedingCount: 0,
  harshCount: 0,
  idleMinutes: 0,
});

export async function getEventAggregates(
  fastify: FastifyInstance,
  vehicleIds: string[],
  start: Date,
  endExclusive: Date
): Promise<Map<string, EventAggregate>> {
  const aggregates = new Map<string, EventAggregate>();

  if (vehicleIds.length === 0) {
    return aggregates;
  }

  const results = await fastify.prisma.$queryRaw<
    Array<{
      vehicleId: string;
      type: string;
      count: bigint;
      total_duration: number | null;
    }>
  >`
    SELECT
      "vehicle_id" AS "vehicleId",
      type,
      COUNT(*) as count,
      SUM(CASE WHEN type = 'IDLE_END' THEN "value" ELSE 0 END) as total_duration
    FROM "event"
    WHERE "vehicle_id" = ANY(${vehicleIds}::uuid[])
      AND type IN ('SPEEDING_END', 'HARSH_ACCELERATION', 'HARSH_BRAKING', 'HARSH_CORNERING', 'IDLE_END')
      AND timestamp >= ${start}
      AND timestamp < ${endExclusive}
    GROUP BY "vehicle_id", type
  `;

  // A trip is an activity; it counts in the period it ended in.
  const trips = await fastify.prisma.$queryRaw<
    Array<{ vehicleId: string; count: bigint; total_distance: number | null }>
  >`
    SELECT
      "vehicle_id" AS "vehicleId",
      COUNT(*) as count,
      SUM("distance_m") / 1000.0 as total_distance
    FROM "activity"
    WHERE "vehicle_id" = ANY(${vehicleIds}::uuid[])
      AND "kind" = 'trip'
      AND "ended_at" >= ${start}
      AND "ended_at" < ${endExclusive}
    GROUP BY "vehicle_id"
  `;

  const ensureAggregate = (vehicleId: string): EventAggregate => {
    const existing = aggregates.get(vehicleId);
    if (existing) return existing;
    const created = createEmptyAggregate();
    aggregates.set(vehicleId, created);
    return created;
  };

  for (const row of results) {
    const aggregate = ensureAggregate(row.vehicleId);
    const count = Number(row.count);

    switch (row.type) {
      case 'SPEEDING_END':
        aggregate.speedingCount += count;
        break;
      case 'HARSH_ACCELERATION':
      case 'HARSH_BRAKING':
      case 'HARSH_CORNERING':
        aggregate.harshCount += count;
        break;
      case 'IDLE_END':
        if (row.total_duration && row.total_duration > 0) {
          aggregate.idleMinutes = Math.round(row.total_duration / 60);
        }
        break;
    }
  }

  for (const row of trips) {
    const aggregate = ensureAggregate(row.vehicleId);
    aggregate.trips += Number(row.count);
    if (row.total_distance && row.total_distance > 0) {
      aggregate.distance = Math.round(Number(row.total_distance) * 100) / 100;
    }
  }

  return aggregates;
}
