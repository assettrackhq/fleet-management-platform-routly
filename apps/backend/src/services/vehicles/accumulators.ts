import type { FastifyInstance } from 'fastify';

export function findVehicleAccumulators(fastify: FastifyInstance, vehicleId: string) {
  return fastify.prisma.vehicleAccumulator.findMany({ where: { vehicleId } });
}

export function findAccumulatorReadings(fastify: FastifyInstance, vehicleId: string) {
  return fastify.prisma.vehicleAccumulator.findMany({
    where: { vehicleId },
    select: { kind: true, raw: true, offset: true },
  });
}
