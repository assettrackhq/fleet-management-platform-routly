import type { FastifyInstance } from 'fastify';

export function listVehicleCommands(
  fastify: FastifyInstance,
  organizationId: string,
  vehicleId: string,
  limit: number
) {
  return fastify.prisma.deviceCommand.findMany({
    where: { organizationId, vehicleId },
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
}

/** The vehicle a command was sent to, within the organisation that sent it. */
export function findCommandVehicle(
  fastify: FastifyInstance,
  organizationId: string,
  commandId: string
) {
  return fastify.prisma.deviceCommand.findFirst({
    where: { id: commandId, organizationId },
    select: { vehicleId: true },
  });
}
