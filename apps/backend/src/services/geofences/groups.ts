import type { CreateGeofenceGroupInput, UpdateGeofenceGroupInput } from '@routly/shared';
import type { FastifyInstance } from 'fastify';

const WITH_COUNT = { _count: { select: { Geofence: true } } } as const;

export function listGeofenceGroups(fastify: FastifyInstance, organizationId: string) {
  return fastify.prisma.geofenceGroup.findMany({
    where: { organizationId, isActive: true },
    include: WITH_COUNT,
    orderBy: { name: 'asc' },
  });
}

export function createGeofenceGroup(
  fastify: FastifyInstance,
  organizationId: string,
  data: CreateGeofenceGroupInput
) {
  return fastify.prisma.geofenceGroup.create({
    data: {
      name: data.name,
      description: data.description ?? null,
      color: data.color,
      organizationId,
    },
  });
}

export function findGeofenceGroup(fastify: FastifyInstance, id: string) {
  return fastify.prisma.geofenceGroup.findUnique({ where: { id }, include: WITH_COUNT });
}

type GroupRow = NonNullable<Awaited<ReturnType<typeof findGeofenceGroup>>>;

/** Fields left out of a patch keep the stored value. */
export function updateGeofenceGroup(
  fastify: FastifyInstance,
  existing: GroupRow,
  data: UpdateGeofenceGroupInput
) {
  return fastify.prisma.geofenceGroup.update({
    where: { id: existing.id },
    data: {
      name: data.name ?? existing.name,
      description: data.description !== undefined ? data.description : existing.description,
      color: data.color ?? existing.color,
    },
    include: WITH_COUNT,
  });
}

export async function deleteGeofenceGroup(fastify: FastifyInstance, id: string): Promise<void> {
  await fastify.prisma.geofenceGroup.delete({ where: { id } });
}
