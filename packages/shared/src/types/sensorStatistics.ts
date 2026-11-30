import { z } from 'zod';
import { SENSOR_TYPES, type SensorType } from './sensorTypes.js';

/**
 * Sensor statistics over a record's time window (#265): what a trip, an
 * activity or an event read from one of its unit's sensors between its start
 * and its end.
 *
 * A statistic is asked for as `<sensor type>.<statistic>`, e.g.
 * `fuel_consumed.delta` or `temperature.max`. The type, not a sensor name:
 * a fleet's units name their sensors differently, and a column has to mean
 * the same thing on every row. The first sensor of the type (index 1) is the
 * one read.
 */

export const SENSOR_STATISTICS = [
  'initial',
  'final',
  'min',
  'max',
  'avg',
  'delta',
  'timeOn',
] as const;

export type SensorStatistic = (typeof SENSOR_STATISTICS)[number];

/**
 * Counters only ever go up — until a device is replaced or a workshop resets
 * one. Their `delta` is the sum of the steps forward, so a reset costs one
 * step rather than turning the figure negative.
 */
export const COUNTER_SENSOR_TYPES: readonly SensorType[] = [
  'mileage',
  'engine_hours',
  'fuel_consumed',
];

/** Which statistics a type answers. Text sensors answer none. */
export function sensorStatisticsFor(type: SensorType): readonly SensorStatistic[] {
  if (COUNTER_SENSOR_TYPES.includes(type)) return ['initial', 'final', 'delta'];
  const kind = SENSOR_TYPES[type].value;
  if (kind === 'boolean') return ['timeOn'];
  if (kind === 'number') return ['initial', 'final', 'min', 'max', 'avg'];
  return [];
}

export type SensorStatKey = `${SensorType}.${SensorStatistic}`;

/** A key split into its type and statistic, or null when the pair does not exist. */
export function parseSensorStatKey(
  key: string
): { type: SensorType; statistic: SensorStatistic } | null {
  const [type, statistic, ...rest] = key.split('.');
  if (rest.length > 0 || !type || !statistic || !Object.hasOwn(SENSOR_TYPES, type)) return null;
  const allowed = sensorStatisticsFor(type as SensorType) as readonly string[];
  if (!allowed.includes(statistic)) return null;
  return { type: type as SensorType, statistic: statistic as SensorStatistic };
}

/** Bounded: every key is one more aggregate per record on the page. */
export const MAX_SENSOR_STATS = 12;

/** `?sensorStats=fuel_consumed.delta,temperature.max`, validated and de-duplicated. */
export const sensorStatsQuery = z
  .string()
  .transform((value) => [
    ...new Set(
      value
        .split(',')
        .map((key) => key.trim())
        .filter(Boolean)
    ),
  ])
  .pipe(
    z
      .array(
        z.string().refine((key) => parseSensorStatKey(key) !== null, {
          message: 'Not a sensor statistic: expected <sensor type>.<statistic>',
        })
      )
      .max(MAX_SENSOR_STATS)
  )
  .transform((keys) => keys as SensorStatKey[]);

/**
 * The statistics the tables offer as columns: the ones a fleet asks for,
 * rather than every pair the catalogue allows.
 */
export const SENSOR_STAT_COLUMNS: readonly SensorStatKey[] = [
  'fuel_consumed.delta',
  'fuel_level.initial',
  'fuel_level.final',
  'fuel_level.min',
  'mileage.delta',
  'engine_hours.delta',
  'rpm.max',
  'rpm.avg',
  'engine_temperature.max',
  'temperature.min',
  'temperature.max',
  'temperature.avg',
  'external_voltage.min',
  'load_weight.initial',
  'load_weight.final',
  'ignition.timeOn',
  'door.timeOn',
  'cargo_door.timeOn',
  'private_use.timeOn',
  'digital_input.timeOn',
  'analog.avg',
];
