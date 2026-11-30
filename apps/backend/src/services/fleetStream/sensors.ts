import type { AssetClass } from '@routly/shared';
import type { SeriesColumn, TelemetryRow } from 'fleet-telematics-store';
import type { SensorConfig } from '../../types/telemetry.js';

/**
 * The telemetry channels a live fleet view can show as a column.
 *
 * These are the normalised channels, not the raw tracker fields: they are the
 * typed columns every message carries. The rest of a message's numeric
 * parameters sit in the open `sensors` map, which the vehicle page reads per
 * vehicle (`/v1/vehicles/{id}/state`); a fleet-wide column over it would need
 * every vehicle's map read on every poll, so the live board stays on these.
 */
export interface SensorChannel {
  key: string;
  unit: string | null;
  kind: 'number' | 'boolean';
  /** The `channelConfig` key that declares this channel, when one exists. */
  configKey?: keyof SensorConfig;
  /** Decimal places a UI should round to; a voltage and a speed are not alike. */
  precision: number;
  /**
   * True for channels every position carries, where zero is a reading rather
   * than a silence: a parked vehicle really is doing 0 km/h with the ignition
   * off, and blanking that would be a lie the other channels do not tell.
   */
  alwaysPresent?: boolean;
}

export const SENSOR_CHANNELS: readonly SensorChannel[] = [
  {
    key: 'speed',
    unit: 'km/h',
    kind: 'number',
    configKey: 'speed',
    precision: 0,
    alwaysPresent: true,
  },
  {
    key: 'ignition',
    unit: null,
    kind: 'boolean',
    configKey: 'ignition',
    precision: 0,
    alwaysPresent: true,
  },
  { key: 'fuelLevel', unit: 'L', kind: 'number', configKey: 'fuel', precision: 1 },
  { key: 'mileage', unit: 'km', kind: 'number', configKey: 'mileage', precision: 0 },
  {
    key: 'externalVoltage',
    unit: 'V',
    kind: 'number',
    configKey: 'externalVoltage',
    precision: 1,
  },
  { key: 'batteryVoltage', unit: 'V', kind: 'number', configKey: 'batteryVoltage', precision: 2 },
  { key: 'gsmSignal', unit: null, kind: 'number', precision: 0 },
  { key: 'satellites', unit: null, kind: 'number', precision: 0 },
  { key: 'hdop', unit: null, kind: 'number', precision: 1 },
  { key: 'altitude', unit: 'm', kind: 'number', precision: 0 },
] as const;

/** Where each channel lives on a stored telemetry row. */
export const CHANNEL_COLUMNS: Record<string, SeriesColumn> = {
  speed: 'speed',
  ignition: 'ignition',
  fuelLevel: 'fuel_level',
  mileage: 'mileage',
  externalVoltage: 'external_voltage',
  batteryVoltage: 'battery_voltage',
  gsmSignal: 'gsm_signal',
  satellites: 'satellites',
  hdop: 'hdop',
  altitude: 'altitude',
};

export type SensorValues = Record<string, number | boolean | null>;

/**
 * Read one vehicle's channels off its latest position.
 *
 * A channel reads `null` when the vehicle has nothing to say about it, and
 * deciding that is not free: every telemetry column defaults to `0`, so a
 * missing sensor and a genuine zero are the same byte in storage. Outside the
 * always-present channels, one counts as reported when the vehicle declares it
 * in `channelConfig` or the latest value is non-zero.
 *
 * note: an undeclared sensor sitting at a true zero — a tank drained to empty,
 * a vehicle at sea level — reads blank rather than zero. The upgrade path is a
 * per-vehicle channel inventory kept by the normaliser, which the open
 * `sensors` map now makes possible.
 *
 * An unpowered asset reads no ignition at all. A trailer's tracker either has
 * no ignition line or is spliced into the tractor's, and either way the value
 * describes some other vehicle's engine; `deriveVehicleStatus` ignores it for
 * the same reason.
 */
export function readSensors(
  row: TelemetryRow | null,
  channelConfig: SensorConfig | null,
  assetClass: AssetClass = 'POWERED'
): SensorValues {
  const values: SensorValues = {};

  for (const channel of SENSOR_CHANNELS) {
    if (!row || (channel.key === 'ignition' && assetClass === 'UNPOWERED')) {
      values[channel.key] = null;
      continue;
    }

    const raw = row[CHANNEL_COLUMNS[channel.key]];
    const numeric = typeof raw === 'number' && Number.isFinite(raw) ? raw : null;
    const declared = channel.configKey ? channelConfig?.[channel.configKey] != null : false;
    const reported = channel.alwaysPresent || declared || numeric !== 0;

    if (numeric === null || !reported) {
      values[channel.key] = null;
      continue;
    }

    values[channel.key] = channel.kind === 'boolean' ? numeric !== 0 : numeric;
  }

  return values;
}

/**
 * The channels worth offering as columns for this set of vehicles.
 *
 * Ordered as `SENSOR_CHANNELS` declares them so the column picker does not
 * reshuffle itself between polls.
 */
export function availableChannels(readings: SensorValues[]): SensorChannel[] {
  return SENSOR_CHANNELS.filter((channel) =>
    readings.some((values) => values[channel.key] !== null)
  );
}
