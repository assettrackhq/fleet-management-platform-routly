import type { FastifyInstance } from 'fastify';
import type { SensorDefinitions } from 'fleet-telematics-ingest';

/** The system rung and the organization's own, for every tracker family. */
export function listMappingRungs(fastify: FastifyInstance, organizationId: string) {
  return fastify.prisma.sensorMapping.findMany({
    where: { OR: [{ organizationId: null }, { organizationId }] },
    select: {
      trackerType: true,
      organizationId: true,
      definitions: true,
      updatedAt: true,
    },
  });
}

/** `scope` is the organization id, or null for the system mapping. */
export async function saveSensorMapping(
  fastify: FastifyInstance,
  scope: string | null,
  trackerType: string,
  definitions: SensorDefinitions
) {
  // Upserting on a nullable column: `upsert` needs a unique input, and the
  // system rung's uniqueness is a partial index Prisma cannot name. Find
  // then write, which is safe here because these are edited by hand.
  const existing = await fastify.prisma.sensorMapping.findFirst({
    where: { organizationId: scope, trackerType },
    select: { id: true },
  });

  return existing
    ? fastify.prisma.sensorMapping.update({ where: { id: existing.id }, data: { definitions } })
    : fastify.prisma.sensorMapping.create({
        data: { organizationId: scope, trackerType, definitions },
      });
}
