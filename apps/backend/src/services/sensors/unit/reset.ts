import type { FastifyInstance } from 'fastify';
import { invalidateUnitSensors } from './materialize.js';

/**
 * Puts a unit back on the shared tracker mapping (#193): its own list, empty
 * or not, is removed, and later changes to the mapping reach it again. A
 * deliberate action of its own — removing the last sensor leaves an own,
 * empty list, which reads nothing.
 *
 * @returns the number of sensors removed, or null when the unit already
 *   read the shared mapping and nothing changed
 */
export async function returnToMapping(
  fastify: FastifyInstance,
  vehicle: { id: string; ownSensors: boolean }
): Promise<number | null> {
  const removed = await fastify.prisma.$transaction(async (tx) => {
    const { count } = await tx.sensor.deleteMany({ where: { vehicleId: vehicle.id } });
    if (count === 0 && !vehicle.ownSensors) return null;
    await tx.vehicle.update({
      where: { id: vehicle.id },
      data: {
        ownSensors: false,
      },
    });
    return count;
  });
  if (removed !== null) await invalidateUnitSensors(fastify);
  return removed;
}
