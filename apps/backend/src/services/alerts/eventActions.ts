import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { visibleTo } from '../events/visibleTo.js';
import { forgetConfig } from '../ingest/configCache.js';

/** The join rows that scope an action, read as the id lists the API speaks. */
export const ACTION_TARGETS = {
  vehicleTargets: { select: { vehicleId: true } },
  groupTargets: { select: { groupId: true } },
  geofenceTargets: { select: { geofenceId: true } },
} as const;

interface WithTargets {
  vehicleTargets: Array<{ vehicleId: string }>;
  groupTargets: Array<{ groupId: string }>;
  geofenceTargets: Array<{ geofenceId: string }>;
}

/** An action with `vehicleIds`, `groupIds` and `geofenceIds`; empty lists mean the whole fleet. */
export function withTargets<Row extends WithTargets>(row: Row) {
  const { vehicleTargets, groupTargets, geofenceTargets, ...rest } = row;
  return {
    ...rest,
    vehicleIds: vehicleTargets.map((t) => t.vehicleId),
    groupIds: groupTargets.map((t) => t.groupId),
    geofenceIds: geofenceTargets.map((t) => t.geofenceId),
  };
}

interface Targets {
  vehicleIds?: string[];
  groupIds?: string[];
  geofenceIds?: string[];
}

export async function listEventActions(
  fastify: FastifyInstance,
  organizationId: string,
  eventTypeId: string | undefined
) {
  const rows = await fastify.prisma.eventAction.findMany({
    where: { organizationId, ...(eventTypeId ? { eventTypeId } : {}) },
    include: ACTION_TARGETS,
    orderBy: { createdAt: 'asc' },
  });
  return rows.map(withTargets);
}

export function findVisibleEventType(fastify: FastifyInstance, organizationId: string, id: string) {
  return fastify.prisma.eventTypeConfig.findFirst({
    where: { id, ...visibleTo(organizationId) },
    select: { id: true, name: true },
  });
}

const unique = (ids: string[]) => [...new Set(ids)];

export async function createEventAction(
  fastify: FastifyInstance,
  organizationId: string,
  data: Omit<Prisma.EventActionUncheckedCreateInput, 'organizationId'> & Targets
) {
  const { vehicleIds = [], groupIds = [], geofenceIds = [], ...fields } = data;
  const row = await fastify.prisma.eventAction.create({
    data: {
      ...fields,
      severity: fields.severity ?? null,
      organizationId,
      vehicleTargets: {
        createMany: {
          data: unique(vehicleIds).map((vehicleId) => ({ vehicleId })),
        },
      },
      groupTargets: {
        createMany: { data: unique(groupIds).map((groupId) => ({ groupId })) },
      },
      geofenceTargets: {
        createMany: {
          data: unique(geofenceIds).map((geofenceId) => ({ geofenceId })),
        },
      },
    },
    include: ACTION_TARGETS,
  });
  await forgetConfig(fastify.cache, organizationId, 'event-actions');
  return withTargets(row);
}

export async function findEventActionWithType(
  fastify: FastifyInstance,
  organizationId: string,
  id: string
) {
  const row = await fastify.prisma.eventAction.findFirst({
    where: { id, organizationId },
    include: { EventType: { select: { id: true, name: true } }, ...ACTION_TARGETS },
  });
  return row && withTargets(row);
}

/** Changes the fields sent; a target list that is sent replaces the whole list. */
export async function updateEventAction(
  fastify: FastifyInstance,
  _organizationId: string,
  id: string,
  data: Prisma.EventActionUncheckedUpdateInput & Targets
) {
  const { vehicleIds, groupIds, geofenceIds, ...fields } = data;
  const row = await fastify.prisma.eventAction.update({
    where: { id },
    data: {
      ...fields,
      ...(vehicleIds && {
        vehicleTargets: {
          deleteMany: {},
          createMany: {
            data: unique(vehicleIds).map((vehicleId) => ({ vehicleId })),
          },
        },
      }),
      ...(groupIds && {
        groupTargets: {
          deleteMany: {},
          createMany: { data: unique(groupIds).map((groupId) => ({ groupId })) },
        },
      }),
      ...(geofenceIds && {
        geofenceTargets: {
          deleteMany: {},
          createMany: {
            data: unique(geofenceIds).map((geofenceId) => ({ geofenceId })),
          },
        },
      }),
    },
    include: ACTION_TARGETS,
  });
  await forgetConfig(fastify.cache, row.organizationId, 'event-actions');
  return withTargets(row);
}

export async function deleteEventAction(fastify: FastifyInstance, id: string): Promise<void> {
  const { organizationId } = await fastify.prisma.eventAction.delete({
    where: { id },
    select: { organizationId: true },
  });
  await forgetConfig(fastify.cache, organizationId, 'event-actions');
}
