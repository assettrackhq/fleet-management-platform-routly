import type { Prisma } from '@prisma/client';
import type { CreateGeofenceInput } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { badRequest } from '../../utils/httpErrors.js';

export { geofencesToCheck, listGeofences } from './storeQueries.js';

/** The relations a geofence carries to the client. */
const GEOFENCE_DETAIL = {
  GeofenceGroup: { select: { id: true, name: true, color: true } },
  vehicleLinks: { select: { Vehicle: { select: { id: true, name: true, plateNumber: true } } } },
} as const;

/** A geofence with its vehicles as a list, not as the join rows that hold them. */
function withVehicles<Row extends { vehicleLinks: Array<{ Vehicle: unknown }> }>(row: Row) {
  const { vehicleLinks, ...rest } = row;
  return { ...rest, Vehicle: vehicleLinks.map((link) => link.Vehicle) as Array<unknown> };
}

/** Invalidate the geofence cache the event evaluators read. */
async function invalidateGeofenceCache(fastify: FastifyInstance): Promise<void> {
  try {
    await fastify.redis.del('geofences:all');
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to clear geofence cache');
  }
}

/** After a write: both caches that hold the geofence set. */
async function refreshGeofenceCaches(fastify: FastifyInstance): Promise<void> {
  await invalidateGeofenceCache(fastify);
  await fastify.cache?.invalidatePattern('ingest:geofences:*');
  fastify.geofenceConfig.clearCache();
}

/** Vehicles named on a geofence must all exist and belong to the organisation. */
export async function assertVehiclesInOrganization(
  fastify: FastifyInstance,
  organizationId: string | undefined,
  vehicleIds: string[]
): Promise<void> {
  const vehicles = await fastify.prisma.vehicle.findMany({
    where: { id: { in: vehicleIds } },
    select: { id: true, organizationId: true },
  });
  const foreign = organizationId ? vehicles.filter((v) => v.organizationId !== organizationId) : [];
  if (foreign.length > 0 || vehicles.length !== vehicleIds.length) {
    badRequest('One or more vehicles not found or do not belong to your organization');
  }
}

/**
 * The group is a label that gets included in the response — same rule as
 * vehicles: a foreign id would leak the other org's group name.
 */
export async function assertGeofenceGroupInOrganization(
  fastify: FastifyInstance,
  organizationId: string | undefined,
  groupId: string
): Promise<void> {
  const group = await fastify.prisma.geofenceGroup.findFirst({
    where: { id: groupId, organizationId },
    select: { id: true },
  });
  if (!group) badRequest('Group not found in your organization');
}

export function findGeofence(fastify: FastifyInstance, id: string) {
  return fastify.prisma.geofence.findUnique({ where: { id } });
}

export async function findGeofenceDetail(fastify: FastifyInstance, id: string) {
  const row = await fastify.prisma.geofence.findUnique({ where: { id }, include: GEOFENCE_DETAIL });
  return row && withVehicles(row);
}

export async function createGeofence(
  fastify: FastifyInstance,
  organizationId: string,
  data: CreateGeofenceInput
) {
  const geofence = await fastify.prisma.geofence.create({
    data: {
      name: data.name,
      description: data.description ?? null,
      type: data.type,
      geometry: data.geometry ?? undefined,
      centerLat: data.centerLat ?? null,
      centerLon: data.centerLon ?? null,
      radius: data.radius ?? null,
      color: data.color,
      category: data.category,
      speedLimit: data.speedLimit ?? null,
      alertOnEnter: data.alertOnEnter,
      alertOnExit: data.alertOnExit,
      alertMinDwell: data.alertMinDwell ?? null,
      alertMaxDwell: data.alertMaxDwell ?? null,
      activeStartTime: data.activeStartTime ?? null,
      activeEndTime: data.activeEndTime ?? null,
      activeDays: data.activeDays ?? [0, 1, 2, 3, 4, 5, 6],
      applyToAll: data.applyToAll,
      groupId: data.groupId ?? null,
      organizationId,
      vehicleLinks: data.vehicleIds?.length
        ? {
            createMany: {
              data: data.vehicleIds.map((vehicleId) => ({ vehicleId })),
            },
          }
        : undefined,
    },
    include: GEOFENCE_DETAIL,
  });
  await refreshGeofenceCaches(fastify);
  return withVehicles(geofence);
}

export async function updateGeofence(
  fastify: FastifyInstance,
  id: string,
  data: Prisma.GeofenceUpdateInput
) {
  const geofence = await fastify.prisma.geofence.update({
    where: { id },
    data,
    include: GEOFENCE_DETAIL,
  });
  await refreshGeofenceCaches(fastify);
  return withVehicles(geofence);
}

export async function deleteGeofence(fastify: FastifyInstance, id: string): Promise<void> {
  await fastify.prisma.geofence.delete({ where: { id } });
  await refreshGeofenceCaches(fastify);
}
