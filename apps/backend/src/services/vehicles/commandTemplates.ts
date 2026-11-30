import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { currentDeviceOf, withCurrentDevice } from '../devices/identity.js';
import { trackerTypeOf } from '../sensors/unit/resolve.js';

export async function vehicleTrackerFamily(
  fastify: FastifyInstance,
  vehicleId: string
): Promise<string | null> {
  const vehicle = await fastify.prisma.vehicle.findUnique({
    where: { id: vehicleId },
    select: { ...currentDeviceOf({ deviceType: { select: { protocol: true } } }) },
  });
  return (vehicle && trackerTypeOf(withCurrentDevice(vehicle))) ?? null;
}

export function listCommandTemplates(
  fastify: FastifyInstance,
  organizationId: string,
  family: string | null
) {
  return fastify.prisma.commandTemplate.findMany({
    // A vehicle with no family still sees the any-family ones.
    where: {
      organizationId,
      OR: [{ trackerType: null }, ...(family ? [{ trackerType: family }] : [])],
    },
    orderBy: { name: 'asc' },
  });
}

export function createCommandTemplate(
  fastify: FastifyInstance,
  data: Prisma.CommandTemplateUncheckedCreateInput
) {
  return fastify.prisma.commandTemplate.create({ data });
}

/** How many templates were deleted: zero when the id is not this organisation's. */
export async function deleteCommandTemplate(
  fastify: FastifyInstance,
  organizationId: string,
  id: string
): Promise<number> {
  const { count } = await fastify.prisma.commandTemplate.deleteMany({
    where: { id, organizationId },
  });
  return count;
}
