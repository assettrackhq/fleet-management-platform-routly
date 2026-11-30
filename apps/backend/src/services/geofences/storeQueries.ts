import type { Prisma } from '@prisma/client';
import type { GeofencesQueryParams } from '@routly/shared';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { geofenceVisibility } from './access.js';
import { GEOFENCE_EVENT_TYPES } from './events.js';

/** A page of the organisation's geofences the caller may see. */
export async function listGeofences(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string | undefined,
  query: GeofencesQueryParams
) {
  const { page, limit, search, category, groupId, isActive } = query;
  const where: Prisma.GeofenceWhereInput = { organizationId };
  const and: Prisma.GeofenceWhereInput[] = [];

  if (search) {
    and.push({
      OR: [
        { name: { contains: search, mode: 'insensitive' } },
        { description: { contains: search, mode: 'insensitive' } },
      ],
    });
  }
  if (category) where.category = category;
  if (groupId) where.groupId = groupId;
  if (isActive !== undefined) where.isActive = isActive;

  const visibility = await geofenceVisibility(fastify, request);
  if (visibility) and.push(visibility);
  if (and.length > 0) where.AND = and;

  const [total, rows] = await Promise.all([
    fastify.prisma.geofence.count({ where }),
    fastify.prisma.geofence.findMany({
      where,
      include: {
        GeofenceGroup: { select: { id: true, name: true, color: true } },
        _count: {
          select: {
            vehicleLinks: true,
            events: { where: { type: { in: GEOFENCE_EVENT_TYPES } } },
          },
        },
      },
      orderBy: { name: 'asc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { rows, total };
}

/** The active geofences a point can be checked against, as the caller may see them. */
export async function geofencesToCheck(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string | undefined,
  vehicleId: string | undefined
) {
  const where: Prisma.GeofenceWhereInput = { isActive: true, organizationId };
  const and: Prisma.GeofenceWhereInput[] = [];
  if (vehicleId) {
    and.push({ OR: [{ applyToAll: true }, { vehicleLinks: { some: { vehicleId } } }] });
  }
  const visibility = await geofenceVisibility(fastify, request);
  if (visibility) and.push(visibility);
  if (and.length > 0) where.AND = and;

  return fastify.prisma.geofence.findMany({
    where,
    select: {
      id: true,
      name: true,
      type: true,
      geometry: true,
      centerLat: true,
      centerLon: true,
      radius: true,
      category: true,
      speedLimit: true,
    },
  });
}
