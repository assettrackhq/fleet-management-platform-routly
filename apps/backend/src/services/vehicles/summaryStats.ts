import { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';

export async function summaryStats(
  fastify: FastifyInstance,
  vehicleIds: string[],
  start: Date,
  endExclusive: Date
) {
  // Get total daily stats from events and trips — scoped to THIS organization's
  // vehicles so a multi-tenant deployment never aggregates other orgs' events.
  const summaryEventTypes = [
    'SPEEDING_END',
    'HARSH_ACCELERATION',
    'HARSH_BRAKING',
    'HARSH_CORNERING',
  ] as const;

  let totalTrips = 0;
  let totalSpeedingEvents = 0;
  let totalHarshEvents = 0;
  let totalDistance = 0;
  let totalIdleMinutes = 0;

  // No vehicles → no events to aggregate (and `IN ()` is invalid SQL).
  if (vehicleIds.length > 0) {
    const [eventCounts, tripStats, idleStats] = await Promise.all([
      fastify.prisma.event.groupBy({
        by: ['type'],
        where: {
          vehicleId: { in: vehicleIds },
          timestamp: { gte: start, lt: endExclusive },
          type: { in: [...summaryEventTypes] },
        },
        _count: { type: true },
      }),
      fastify.prisma.$queryRaw<[{ trips: bigint; total_distance: number }]>`
            SELECT COUNT(*) as trips, COALESCE(SUM("distance_m"), 0) / 1000.0 as total_distance
            FROM "activity"
            WHERE "kind" = 'trip'
              AND "vehicle_id" IN (${Prisma.join(vehicleIds.map((id) => Prisma.sql`${id}::uuid`))})
              AND "ended_at" >= ${start}
              AND "ended_at" < ${endExclusive}
          `,
      fastify.prisma.$queryRaw<[{ total_idle_seconds: number }]>`
            SELECT COALESCE(SUM("value"), 0) as total_idle_seconds
            FROM "event"
            WHERE type = 'IDLE_END'
              AND "vehicle_id" IN (${Prisma.join(vehicleIds.map((id) => Prisma.sql`${id}::uuid`))})
              AND timestamp >= ${start}
              AND timestamp < ${endExclusive}
          `,
    ]);

    for (const row of eventCounts) {
      const count = row._count?.type ?? 0;
      switch (row.type) {
        case 'SPEEDING_END':
          totalSpeedingEvents += count;
          break;
        case 'HARSH_ACCELERATION':
        case 'HARSH_BRAKING':
        case 'HARSH_CORNERING':
          totalHarshEvents += count;
          break;
      }
    }

    totalTrips = Number(tripStats[0]?.trips ?? 0);
    totalDistance = Math.round(Number(tripStats[0]?.total_distance ?? 0) * 100) / 100;
    totalIdleMinutes = Math.round((idleStats[0]?.total_idle_seconds ?? 0) / 60);
  }

  return {
    trips: totalTrips,
    distance: totalDistance,
    speedingEvents: totalSpeedingEvents,
    harshEvents: totalHarshEvents,
    idleMinutes: totalIdleMinutes,
  };
}
