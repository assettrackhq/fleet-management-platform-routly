import {
  CAPTURABLE_SENSOR_TYPES,
  type CapturedSensorValues,
  eventTypeOfSlug,
  SENSOR_TYPES,
  type SensorType,
} from '@routly/shared';
import { vehicles } from './data';
import { eventTypes } from './operations';
import { equippedTypes, sensorReadingAt } from './sensorStats';

/**
 * Sensor values captured at the moment of an event (#267), as the demo's
 * events carry them in `data.sensorValues`.
 *
 * An event captures what its type's output names — `harsh_braking` speaks
 * for `HARSH_BRAKING` — and each value comes from the same figures the
 * sensor statistics answer, so a fill's fuel level at the event agrees with
 * the tank the trips table shows. A unit without the sensor captures null,
 * the way the API stores it: a trailer has no engine to read a temperature
 * off. Speed and mileage are the built-in exceptions (#324): the API reads
 * the message's own value when the unit's mapping fills them, and every demo
 * unit reports both, so speed is the event's own and mileage the odometer.
 */

const CAPTURED = new Map<string, SensorType[]>(
  eventTypes.flatMap((row) => {
    const sensors = (row.outputConfig as { sensors?: SensorType[] } | undefined)?.sensors;
    return sensors?.length ? [[eventTypeOfSlug(row.slug), sensors] as const] : [];
  })
);

interface CapturingEvent {
  id: string;
  vehicleId: string;
  type: string;
  data?: Record<string, unknown> | null;
}

const defaultUnit = (type: SensorType) => (SENSOR_TYPES[type] as { unit?: string }).unit ?? null;

function capturedFor(event: CapturingEvent): CapturedSensorValues | undefined {
  const types = CAPTURED.get(event.type);
  if (!types) return undefined;
  const speed = typeof event.data?.speed === 'number' ? event.data.speed : 0;
  const window = {
    id: event.id,
    vehicleId: event.vehicleId,
    kind: speed > 0 ? 'moving' : 'parked',
  } as const;
  const out: CapturedSensorValues = {};
  for (const type of types) {
    // A fill or a drain says itself what the tank read after it.
    const level = type === 'fuel_level' ? event.data?.newLevel : undefined;
    out[type] =
      type === 'speed'
        ? { value: speed, unit: 'km/h' }
        : typeof level === 'number'
          ? { value: Math.round(level * 10) / 10, unit: 'L' }
          : (sensorReadingAt(window, type) ?? { value: null, unit: defaultUnit(type) });
  }
  return out;
}

/** An event's data with its captured values, when its type captures any. */
export function withCaptured<T extends CapturingEvent>(event: T): T {
  const captured = capturedFor(event);
  return captured ? { ...event, data: { ...(event.data ?? {}), sensorValues: captured } } : event;
}

/** `GET /v1/admin/sensor-types`: what the demo fleet's units carry, and how many of them. */
export function sensorTypesInUse() {
  const counts = new Map<SensorType, number>();
  for (const vehicle of vehicles) {
    // Every unit reports its speed, as a channel of its own.
    for (const type of new Set([...equippedTypes(vehicle.id), 'speed' as const])) {
      counts.set(type, (counts.get(type) ?? 0) + 1);
    }
  }
  return CAPTURABLE_SENSOR_TYPES.filter((type) => counts.has(type)).map((type) => ({
    type,
    units: counts.get(type) ?? 0,
  }));
}
