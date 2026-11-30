import type { FastifyInstance } from 'fastify';

/** A vehicle's sensor names by type, in slot order: `rpm` → `['Engine RPM']`. */
export type SensorNamesByType = Record<string, string[]>;

const CACHE_KEY = 'sensor-types:v1';
/** The same backstop as the definitions cache, which a sensor write clears too. */
const CACHE_TTL_SECONDS = 600;

/**
 * Which sensors each unit has, by type (#192): what lets an event trigger name
 * "the unit's temperature sensor" instead of a raw parameter that differs
 * between trackers. Only units with sensor rows appear.
 */
export async function resolveSensorTypes(
  fastify: FastifyInstance
): Promise<Map<string, SensorNamesByType>> {
  const cached = await fastify.cache.getOrSet(
    CACHE_KEY,
    async () => {
      const rows = await fastify.prisma.sensor.findMany({
        where: { vehicle: { archivedAt: null } },
        select: { vehicleId: true, type: true, name: true },
        orderBy: [{ vehicleId: 'asc' }, { type: 'asc' }, { index: 'asc' }],
      });
      const byVehicle: Record<string, SensorNamesByType> = {};
      for (const row of rows) {
        const types = byVehicle[row.vehicleId] ?? {};
        types[row.type] = [...(types[row.type] ?? []), row.name];
        byVehicle[row.vehicleId] = types;
      }
      return byVehicle;
    },
    CACHE_TTL_SECONDS
  );
  return new Map(Object.entries(cached));
}

export async function invalidateSensorTypes(fastify: FastifyInstance): Promise<void> {
  await fastify.cache.delete(CACHE_KEY);
}
