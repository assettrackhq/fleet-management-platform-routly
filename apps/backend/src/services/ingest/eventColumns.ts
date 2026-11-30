import type { Event } from '../../types/index.js';

const numberOf = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) ? value : null;

const idOf = (value: unknown) => (typeof value === 'string' && value.length > 0 ? value : null);

/**
 * The numeric magnitude of an event, which is what reports sum and sort on:
 * litres for a fuel fill or drain, seconds for an idle, minutes for a dwell.
 * Null for an event with no such figure.
 */
function eventValue(event: Pick<Event, 'type' | 'data'>): number | null {
  const data = (event.data ?? {}) as Record<string, unknown>;
  switch (event.type) {
    case 'FUEL_FILL':
      return numberOf(data.fillAmount) ?? numberOf(data.volume);
    case 'FUEL_DRAIN':
      return numberOf(data.drainAmount) ?? numberOf(data.volume);
    case 'IDLE_END':
      return numberOf(data.duration);
    case 'GEOFENCE_DWELL_MIN':
    case 'GEOFENCE_DWELL_MAX':
      return numberOf(data.dwellMinutes);
    default:
      return null;
  }
}

/** The event's references and magnitude as columns, lifted out of `data` (which keeps them too). */
export function eventColumns(event: Pick<Event, 'type' | 'data'>) {
  const data = (event.data ?? {}) as Record<string, unknown>;
  return {
    eventTypeId: idOf(data.eventTypeId),
    geofenceId: idOf(data.geofenceId),
    value: eventValue(event),
  };
}
