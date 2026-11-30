import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toPrismaWhere } from '../../lib/rbac/index.js';

const WITH_VEHICLE = {
  Vehicle: { select: { id: true, name: true, plateNumber: true } },
} as const;

/** The geofence event types, as the event table spells them and as the API does. */
const GEOFENCE_API_TYPE = {
  GEOFENCE_ENTER: 'ENTER',
  GEOFENCE_EXIT: 'EXIT',
  GEOFENCE_DWELL_MIN: 'DWELL_MIN_ALERT',
  GEOFENCE_DWELL_MAX: 'DWELL_MAX_ALERT',
  GEOFENCE_SPEEDING: 'SPEEDING_IN_ZONE',
} as const;

type ApiType = (typeof GEOFENCE_API_TYPE)[keyof typeof GEOFENCE_API_TYPE];

export const GEOFENCE_EVENT_TYPES = Object.keys(GEOFENCE_API_TYPE);

const eventTypeOf = (apiType: string): string[] =>
  Object.entries(GEOFENCE_API_TYPE)
    .filter(([, api]) => api === apiType)
    .map(([type]) => type);

/** A geofence's events are the `event` rows of its geofence types that carry a position. */
const GEOFENCE_ROWS = {
  type: { in: GEOFENCE_EVENT_TYPES },
  lat: { not: null },
  lon: { not: null },
} as const;

const numberOf = (value: unknown) => (typeof value === 'number' ? value : null);

type EventRow = Prisma.EventGetPayload<{ include: typeof WITH_VEHICLE }>;

/** An `event` row as the geofence API has always shown a crossing. */
function toGeofenceEvent(row: EventRow) {
  const data = (row.data ?? {}) as Record<string, unknown>;
  return {
    id: row.id,
    geofenceId: row.geofenceId as string,
    vehicleId: row.vehicleId,
    Vehicle: row.Vehicle,
    eventType: GEOFENCE_API_TYPE[row.type as keyof typeof GEOFENCE_API_TYPE] as ApiType,
    timestamp: row.timestamp,
    lat: row.lat as number,
    lon: row.lon as number,
    speed: numberOf(data.currentSpeed) ?? numberOf(data.speed),
    dwellMinutes: row.value ?? numberOf(data.dwellMinutes),
    createdAt: row.createdAt,
  };
}

/**
 * The events of a geofence the caller may see, narrowed to a vehicle when one
 * is named. `null`: nothing is reachable (a named vehicle outside the caller's
 * set, or no vehicles at all), so there is nothing to query.
 */
async function reachableEvents(
  fastify: FastifyInstance,
  request: FastifyRequest,
  where: Prisma.EventWhereInput,
  vehicleId: string | undefined
): Promise<Prisma.EventWhereInput | null> {
  const scope = await resolveVehicleScope(fastify, request, {
    vehicleIds: vehicleId ? [vehicleId] : undefined,
  });
  if (scope.kind === 'none') return null;
  return { ...where, ...toPrismaWhere(scope, 'vehicleId') };
}

export interface GeofenceEventsFilter {
  page: number;
  limit: number;
  vehicleId?: string;
  eventType?: string;
  from?: Date;
  to?: Date;
}

/** One page of a geofence's events, newest first. */
export async function listGeofenceEvents(
  fastify: FastifyInstance,
  request: FastifyRequest,
  geofenceId: string,
  filter: GeofenceEventsFilter
) {
  const { page, limit, vehicleId, eventType, from, to } = filter;
  const base: Prisma.EventWhereInput = { geofenceId, ...GEOFENCE_ROWS };
  if (eventType) base.type = { in: eventTypeOf(eventType) };
  if (from || to) {
    base.timestamp = {};
    if (from) base.timestamp.gte = from;
    if (to) base.timestamp.lte = to;
  }

  const where = await reachableEvents(fastify, request, base, vehicleId);
  if (!where) return { events: [], total: 0 };

  const [total, events] = await Promise.all([
    fastify.prisma.event.count({ where }),
    fastify.prisma.event.findMany({
      where,
      include: WITH_VEHICLE,
      orderBy: { timestamp: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  return { events: events.map(toGeofenceEvent), total };
}

/** The ENTER/EXIT events in a window, per vehicle in time order, capped at `limit`. */
export async function geofenceVisitEvents(
  fastify: FastifyInstance,
  request: FastifyRequest,
  geofenceId: string,
  filter: { vehicleId?: string; from: Date; to: Date; limit: number }
) {
  const { vehicleId, from, to, limit } = filter;
  const where = await reachableEvents(
    fastify,
    request,
    {
      geofenceId,
      ...GEOFENCE_ROWS,
      type: { in: eventTypeOf('ENTER').concat(eventTypeOf('EXIT')) },
      timestamp: { gte: from, lte: to },
    },
    vehicleId
  );
  if (!where) return { events: [], totalEvents: 0 };

  const [totalEvents, events] = await Promise.all([
    fastify.prisma.event.count({ where }),
    fastify.prisma.event.findMany({
      where,
      include: WITH_VEHICLE,
      orderBy: [{ vehicleId: 'asc' }, { timestamp: 'asc' }],
      take: limit,
    }),
  ]);
  return { events: events.map(toGeofenceEvent), totalEvents };
}
