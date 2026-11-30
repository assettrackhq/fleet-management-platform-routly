import type { Event } from '../../types/index.js';

/** Discriminators for simultaneous facts, kept separate from the generated row id. */
export function eventNaturalKey(event: Pick<Event, 'vehicleId' | 'type' | 'timestamp' | 'data'>) {
  const data = (event.data ?? {}) as Record<string, unknown>;
  const discriminators = [
    data.eventTypeId ?? null,
    data.geofenceId ?? null,
    data.standard ?? null,
    data.code ?? null,
  ];
  const dedupeKey = discriminators.every((value) => value === null)
    ? ''
    : JSON.stringify(discriminators);
  return { vehicleId: event.vehicleId, type: event.type, timestamp: event.timestamp, dedupeKey };
}
