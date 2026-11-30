import type { FastifyInstance } from 'fastify';
import { BusinessEvent, businessLog } from '../../lib/logger/business.js';
import type { Event } from '../../types/index.js';

const BUSINESS_EVENT_MAP: Record<string, BusinessEvent> = {
  TRIP_START: BusinessEvent.TRIP_STARTED,
  TRIP_END: BusinessEvent.TRIP_COMPLETED,
  GEOFENCE_ENTER: BusinessEvent.GEOFENCE_ENTERED,
  GEOFENCE_EXIT: BusinessEvent.GEOFENCE_EXITED,
  SPEEDING_END: BusinessEvent.SPEEDING_DETECTED,
  HARSH_BRAKING: BusinessEvent.HARSH_BRAKING,
  FUEL_DRAIN: BusinessEvent.FUEL_THEFT,
  FUEL_FILL: BusinessEvent.FUEL_REFILL,
};

type Loggable = Pick<Event, 'vehicleId' | 'type' | 'timestamp' | 'data'>;

export async function logBusinessEvents(
  fastify: FastifyInstance,
  events: Loggable[]
): Promise<void> {
  try {
    const relevantEvents = events.filter((event) => BUSINESS_EVENT_MAP[event.type]);
    if (relevantEvents.length === 0) return;

    const vehicleIds = [...new Set(relevantEvents.map((event) => event.vehicleId))];
    const vehicles = await fastify.prisma.vehicle.findMany({
      where: { id: { in: vehicleIds } },
      select: { id: true, organizationId: true },
    });
    const orgByVehicle = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle.organizationId]));

    for (const event of relevantEvents) {
      const organizationId = orgByVehicle.get(event.vehicleId);
      if (!organizationId) continue;

      businessLog(fastify, {
        event: BUSINESS_EVENT_MAP[event.type],
        organizationId,
        vehicleId: event.vehicleId,
        data: (event.data || {}) as Record<string, unknown>,
        metrics: buildMetrics(event),
      });
    }
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to log business events');
  }
}

function buildMetrics(event: Loggable) {
  const data = (event.data || {}) as Record<string, unknown>;
  return {
    duration: toNumber(data.duration),
    distance: toNumber(data.distance),
    fuelConsumed: toNumber(data.fuelConsumed),
    speed: toNumber(data.speed),
  };
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return undefined;
}
