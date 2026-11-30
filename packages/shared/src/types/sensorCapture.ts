import { z } from 'zod';
import { SENSOR_TYPE_KEYS, SENSOR_TYPES, type SensorType } from './sensorTypes.js';

/**
 * Sensor values an event type captures at the moment of its event (#267).
 *
 * An event type's output names sensor types, not sensor names, for the same
 * reason the statistics do: units name their sensors differently, and one
 * event type applies to all of them. The first sensor of the type is read.
 *
 * The value is the sensor's reading in the last message at or before the
 * event, no older than `CAPTURE_LOOKBACK_SECONDS`; with nothing in that
 * window it is null rather than a stale figure. An on/off sensor reads 1 or
 * 0. Text sensors (a driver key) hold nothing a number can, and are not
 * offered; a virtual sensor has no stored reading and captures null.
 */

/** Fifteen minutes: the gap past which an on/off sensor stops counting time on. */
export const CAPTURE_LOOKBACK_SECONDS = 15 * 60;

/** Bounded: every type is one more window read per event at ingest. */
export const MAX_CAPTURED_SENSORS = 12;

/** The types a value can be captured from: numbers and on/off. */
export const CAPTURABLE_SENSOR_TYPES = SENSOR_TYPE_KEYS.filter(
  (type) => SENSOR_TYPES[type].value !== 'string'
) as [SensorType, ...SensorType[]];

/** The output setting: which sensor types an event captures, de-duplicated. */
export const capturedSensorTypes = z
  .array(z.enum(CAPTURABLE_SENSOR_TYPES))
  .max(MAX_CAPTURED_SENSORS)
  .transform((types) => [...new Set(types)]);

/** One captured reading: null when the unit has no such sensor or nothing recent. */
export interface CapturedSensorValue {
  value: number | null;
  unit: string | null;
}

/** Stored on the event as `data.sensorValues`, keyed by sensor type. */
export type CapturedSensorValues = Partial<Record<SensorType, CapturedSensorValue>>;

export const capturedSensorValuesSchema = z.record(
  z.string(),
  z.object({ value: z.number().nullable(), unit: z.string().nullable() })
);

/** The `data.sensorValues` of an event, or nothing when it captured none. */
export function capturedSensorValuesOf(data: unknown): CapturedSensorValues | undefined {
  if (!data || typeof data !== 'object' || Array.isArray(data)) return undefined;
  const parsed = capturedSensorValuesSchema.safeParse(
    (data as Record<string, unknown>).sensorValues
  );
  return parsed.success ? (parsed.data as CapturedSensorValues) : undefined;
}
