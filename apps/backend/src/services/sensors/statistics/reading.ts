import { CHANNEL_NAMES, SENSOR_TYPES, type SensorChannel, type SensorType } from '@routly/shared';
import type { SeriesColumn } from 'fleet-telematics-store';
import type { StatReading } from '../../../plugins/telemetry/intervalStats.js';
import type { SensorDefinitions } from '../definitions.js';
import { channelOf, compileSensors } from '../unit/compile.js';
import type { SensorRow } from '../unit/types.js';

/**
 * Which stored value a unit's sensor of a type is, for statistics (#265).
 *
 * A channel sensor (the first speed, mileage, fuel level, voltage or ignition
 * sensor) was normalised at ingest into a typed column, which is read as it
 * is. Any other sensor is read the way the expression engine reads it, from
 * its compiled definition. What SQL cannot read — a virtual formula, a state
 * code, text, a validator that is one of those — has no reading, and its
 * statistics are null rather than a guess.
 */

const CHANNEL_COLUMNS: Partial<Record<SensorChannel, SeriesColumn>> = {
  speed: 'speed',
  mileage: 'mileage',
  fuel: 'fuel_level',
  externalVoltage: 'external_voltage',
  batteryVoltage: 'battery_voltage',
  ignition: 'ignition',
};

type Plain = Omit<StatReading, 'validator'>;

function channelReading(channel: SensorChannel): Plain | null {
  const column = CHANNEL_COLUMNS[channel];
  if (!column) return null;
  // The ignition column holds 1 and 0, already inverted and bit-tested at ingest.
  return {
    source: { column },
    kind: channel === 'ignition' ? 'digital' : 'measurement',
    scale: 1,
    offset: 0,
  };
}

type Definition = NonNullable<SensorDefinitions[string]>;

function definitionReading(definition: Definition): Plain | null {
  const checks = {
    ...(definition.lower !== undefined ? { lower: definition.lower } : {}),
    ...(definition.upper !== undefined ? { upper: definition.upper } : {}),
  };
  if (definition.type === 'measurement') {
    return {
      source: { sensors: definition.sources },
      kind: 'measurement',
      scale: definition.scale,
      offset: definition.offset,
      ...(definition.calibration?.length ? { calibration: definition.calibration } : {}),
      ...checks,
      ...(definition.min !== undefined ? { min: definition.min } : {}),
      ...(definition.max !== undefined ? { max: definition.max } : {}),
    };
  }
  if (definition.type === 'digital') {
    return {
      source: { sensors: definition.sources },
      kind: 'digital',
      scale: 1,
      offset: 0,
      ...(definition.bit !== undefined ? { bit: definition.bit } : {}),
      ...(definition.invert ? { invert: true } : {}),
      ...checks,
    };
  }
  return null;
}

const CHANNEL_BY_NAME = new Map(
  Object.entries(CHANNEL_NAMES).map(([channel, name]) => [name, channel as SensorChannel])
);

export interface SensorStatSource {
  reading: StatReading;
  /** The unit the value is in: the column's for a channel, the sensor's own otherwise. */
  unit: string | null;
}

/**
 * The fields a normalized message carries whenever the unit's ingest fills
 * the channel, sensor list or shared mapping (#324): its speed and mileage, in
 * their typed columns. Ignition is left out on purpose: its column stores a
 * missing reading as 0, so a fallback would turn "not reported" into "off".
 * Movement is no sensor type and has no column.
 */
export const BUILT_IN_CHANNELS: Partial<Record<SensorType, SensorChannel>> = {
  speed: 'speed',
  mileage: 'mileage',
};

/** A built-in field read off its column, for a unit with no sensor of the type. */
export function builtInSourceFor(type: SensorType): SensorStatSource | null {
  const channel = BUILT_IN_CHANNELS[type];
  const reading = channel ? channelReading(channel) : null;
  return reading ? { reading, unit: (SENSOR_TYPES[type] as { unit?: string }).unit ?? null } : null;
}

/** The first sensor of `type` on a unit, as a reading; null when it has none SQL can read. */
export function statSourceFor(rows: SensorRow[], type: SensorType): SensorStatSource | null {
  const row = rows.filter((r) => r.type === type).sort((a, b) => a.index - b.index)[0];
  if (!row) return null;
  const defaultUnit = (SENSOR_TYPES[type] as { unit?: string }).unit ?? null;

  const channel = channelOf(row);
  if (channel) {
    const reading = channelReading(channel);
    return reading ? { reading, unit: defaultUnit } : null;
  }

  const { definitions } = compileSensors(rows);
  const definition = definitions[row.name];
  const reading = definition ? definitionReading(definition) : null;
  if (!reading || !definition) return null;

  if (definition.validator === undefined) return { reading, unit: row.unit ?? defaultUnit };

  // A validator is read by name: a channel's, or another sensor's definition.
  const validatorChannel = CHANNEL_BY_NAME.get(definition.validator);
  const target = definitions[definition.validator];
  const validator = validatorChannel
    ? channelReading(validatorChannel)
    : target
      ? definitionReading(target)
      : null;
  // Counting without a validator the sensor has would count what it refuses.
  if (!validator) return null;
  return { reading: { ...reading, validator }, unit: row.unit ?? defaultUnit };
}
