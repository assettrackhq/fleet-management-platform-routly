import type { FastifyInstance } from 'fastify';
import { TRIP_WHERE } from '../trips/tripShape.js';

/** Kilometres the vehicles drove on trips starting within the window. */
export async function tripDistanceByVehicle(
  fastify: FastifyInstance,
  organizationId: string,
  vehicleIds: string[],
  from: Date,
  to: Date
): Promise<Map<string, number>> {
  const trips = await fastify.prisma.activity.groupBy({
    by: ['vehicleId'],
    where: {
      ...TRIP_WHERE,
      vehicleId: { in: vehicleIds },
      Vehicle: { organizationId },
      begin: { gte: from, lte: to },
    },
    _sum: { distanceM: true },
  });
  return new Map(trips.map((row) => [row.vehicleId, (row._sum.distanceM ?? 0) / 1000]));
}
