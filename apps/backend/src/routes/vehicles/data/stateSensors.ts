import { type AssetClass, parseTelemetryTimestamp } from '@routly/shared';
import type { TelemetryMessage } from 'fleet-telematics-store';
import type { Value } from '../../../services/expressions/index.js';
import { readSensors, SENSOR_CHANNELS } from '../../../services/fleetStream/sensors.js';
import type { SensorDefinitions } from '../../../services/sensors/definitions.js';
import { firstPresent } from '../../../services/sensors/definitions.js';
import { sensorReader } from '../../../services/sensors/index.js';
import type { NormalizedMessage, SensorConfig } from '../../../types/telemetry.js';

export interface NamedSensor {
  key: string;
  kind: 'channel' | 'mapped';
  value: Value;
  unit: string | null;
  updatedAt: string | null;
  source: string | null;
}

/**
 * Where the normaliser reads each channel when `channelConfig` names nothing:
 * the provider's own parameter, the name a person looking at the device's
 * documentation will search for.
 */
const DEFAULT_SOURCE: Record<string, string> = {
  speed: 'position.speed',
  ignition: 'engine.ignition.status',
  fuelLevel: 'fuel.level',
  mileage: 'vehicle.mileage',
  externalVoltage: 'external.powersource.voltage',
  batteryVoltage: 'battery.voltage',
  gsmSignal: 'gsm.signal.level',
  satellites: 'position.satellites',
  hdop: 'position.hdop',
  altitude: 'position.altitude',
};

/** The parameter `channelConfig` points a channel at, when it points it anywhere. */
function configuredSource(config: SensorConfig | null, key?: keyof SensorConfig): string | null {
  const entry = key ? config?.[key] : undefined;
  return entry && typeof entry === 'object' && 'source' in entry ? entry.source : null;
}

/** A stored row back into the shape the sensor reader was written for. */
function asMessage(row: TelemetryMessage): NormalizedMessage {
  return {
    ident: row.ident,
    timestamp: parseTelemetryTimestamp(row.timestamp) ?? new Date(Number.NaN),
    lat: row.lat,
    lon: row.lon,
    altitude: row.altitude,
    speed: row.speed,
    course: row.course,
    satellites: row.satellites,
    hdop: row.hdop,
    positionValid: true,
    ignition: row.ignition === 1,
    movement: null,
    gsmSignal: row.gsm_signal,
    batteryVoltage: row.battery_voltage,
    externalVoltage: row.external_voltage,
    fuelLevel: row.fuel_level,
    mileage: row.mileage,
    rawData: row.sensors,
  };
}

/**
 * Every sensor the vehicle has a name for, with the time it last reported.
 *
 * Two kinds. The fixed channels come off the newest message through
 * `readSensors`, so a blank here is a blank on the fleet board too. The mapped
 * ones are read the way a calculator reads them — the vehicle's resolved
 * mapping through `sensorReader` — over the recent messages newest first,
 * because a device sends some parameters only on change or on a slow cadence,
 * and the newest message alone would show a door sensor as null between its
 * reports. The first message that answers gives the value and its time.
 *
 * A mapping that redefines a channel name replaces the channel, which is what
 * `sensorReader` does for a calculator too.
 *
 * note: "recent" is the window the caller fetched (an hour before the last
 * message). A parameter quieter than that reads null; a per-key latest
 * reading kept at ingest would lift the ceiling.
 */
export function namedSensors(
  recent: TelemetryMessage[],
  channelConfig: SensorConfig | null,
  assetClass: AssetClass,
  definitions: SensorDefinitions | undefined
): NamedSensor[] {
  const latest = recent[0] ?? null;
  if (!latest) return [];

  // One reader per message rather than one per (sensor × message): building it
  // reshapes the row and the definitions, and ten mapped sensors over two
  // hundred messages built two thousand of them for one request.
  const entries = Object.entries(definitions ?? {});
  const readers =
    entries.length > 0
      ? recent.map((row) => ({ row, reader: sensorReader(asMessage(row), definitions) }))
      : [];

  const mapped = entries.map(([name, definition]): NamedSensor => {
    for (const { row, reader } of readers) {
      const value = reader.read(name);
      if (value === null) continue;
      const source =
        definition.type === 'virtual'
          ? null
          : (definition.sources.find((path) => firstPresent(row.sensors, [path]) !== undefined) ??
            definition.sources[0]);
      return {
        key: name,
        kind: 'mapped',
        value,
        unit: definition.type === 'measurement' ? (definition.unit ?? null) : null,
        updatedAt: row.timestamp,
        source,
      };
    }
    return {
      key: name,
      kind: 'mapped',
      value: null,
      unit: definition.type === 'measurement' ? (definition.unit ?? null) : null,
      updatedAt: null,
      source: definition.type === 'virtual' ? null : definition.sources[0],
    };
  });

  const overridden = new Set(mapped.map((sensor) => sensor.key));
  const values = readSensors(latest, channelConfig, assetClass);
  const channels = SENSOR_CHANNELS.filter(
    (channel) => values[channel.key] !== null && !overridden.has(channel.key)
  ).map(
    (channel): NamedSensor => ({
      key: channel.key,
      kind: 'channel',
      value: values[channel.key],
      unit: channel.unit,
      updatedAt: latest.timestamp,
      source:
        configuredSource(channelConfig, channel.configKey) ?? DEFAULT_SOURCE[channel.key] ?? null,
    })
  );

  // An engine reading on a trailer is the tractor's, whichever name it came by.
  const all = [...channels, ...mapped];
  return assetClass === 'UNPOWERED' ? all.filter((sensor) => sensor.key !== 'ignition') : all;
}

/** The last message as stored: typed columns by name, and the open map. */
export function rawOf(latest: TelemetryMessage) {
  const { ident: _ident, timestamp, sensors, ...columns } = latest;
  return { timestamp, columns, params: sensors };
}
