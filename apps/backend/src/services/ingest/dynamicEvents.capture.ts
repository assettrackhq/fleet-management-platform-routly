import { capturedSensorTypes, type SensorType } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import type { GeneratedEvent, MergedEventConfig } from '../events/types.js';
import { capturedSensorValues } from '../sensors/statistics/index.js';

/** The sensor types an event type's output captures; none when unset or unreadable. */
function capturedTypesOf(config: Pick<MergedEventConfig, 'outputConfig'>): SensorType[] {
  const parsed = capturedSensorTypes.safeParse(config.outputConfig?.sensors);
  return parsed.success ? parsed.data : [];
}

/**
 * Stores each configured event's captured sensor values on it, as
 * `data.sensorValues`, before the batch is saved (#267). Runs after the
 * telemetry insert, so the message that fired the event is already readable.
 *
 * Best-effort like the rest of the dynamic events: a telemetry store that
 * fails here costs the values, never the events.
 */
export async function attachSensorValues(
  fastify: FastifyInstance,
  events: GeneratedEvent[],
  configsByVehicle: Map<string, MergedEventConfig[]>
): Promise<void> {
  const moments = events.flatMap((event, index) => {
    const typeId = event.data.eventTypeId;
    const config = configsByVehicle.get(event.vehicleId)?.find((c) => c.id === typeId);
    const types = config ? capturedTypesOf(config) : [];
    return types.length > 0
      ? [{ id: String(index), vehicleId: event.vehicleId, at: event.timestamp, types }]
      : [];
  });
  if (moments.length === 0) return;

  try {
    const values = await capturedSensorValues(fastify, moments);
    for (const [index, captured] of values) {
      const event = events[Number(index)];
      if (event) event.data = { ...event.data, sensorValues: captured };
    }
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to capture sensor values for events');
  }
}
