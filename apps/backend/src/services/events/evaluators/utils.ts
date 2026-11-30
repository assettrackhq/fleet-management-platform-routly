import { CHANNEL_NAMES, SENSOR_TYPES, type SensorType, sensorTypeInfo } from '@routly/shared';
import type { NormalizedMessage } from '../../../types/index.js';
import type { SensorDefinitions } from '../../sensors/definitions.js';
import { sensorReader } from '../../sensors/index.js';
import type { SensorNamesByType } from '../../sensors/unitTypes.js';

/** What a SENSOR_* trigger needs to read a unit's sensor by type. */
export interface UnitSensors {
  types: SensorNamesByType;
  definitions: SensorDefinitions;
}

/**
 * A field of the message: a built-in one by name, otherwise the raw
 * telemetry parameter of that name.
 */
export function getParameterValue(
  message: NormalizedMessage,
  parameter: string
): number | boolean | null {
  const paramMap: Record<string, () => number | boolean | null> = {
    speed: () => message.speed,
    fuel_level: () => message.fuelLevel,
    fuelLevel: () => message.fuelLevel,
    ignition: () => message.ignition,
    movement: () => message.movement,
    altitude: () => message.altitude,
    satellites: () => message.satellites,
    hdop: () => message.hdop,
    gsmSignal: () => message.gsmSignal,
    batteryVoltage: () => message.batteryVoltage,
    externalVoltage: () => message.externalVoltage,
    mileage: () => message.mileage,
  };

  const getter = paramMap[parameter];
  if (getter) return getter();

  const rawValue = message.rawData[parameter];
  if (typeof rawValue === 'number' || typeof rawValue === 'boolean') {
    return rawValue;
  }

  return null;
}

/** The field as a number to compare: on/off fields such as ignition read 1 or 0. */
export function numericValue(message: NormalizedMessage, field: string): number | null {
  const value = getParameterValue(message, field);
  if (typeof value === 'boolean') return value ? 1 : 0;
  return value;
}

/**
 * A sensor of the unit, named by type (#192). A channel type (speed, fuel,
 * ignition …) is the normalized field it fills; any other type is the unit's
 * first sensor of it, read through the unit's definitions. Everything else —
 * a built-in field, a raw parameter, a type the unit has no sensor of — reads
 * as it always did, so a trigger written before sensor types keeps firing on
 * the same messages.
 */
function sensorValue(
  message: NormalizedMessage,
  sensor: string,
  units?: UnitSensors
): number | boolean | null {
  const info = Object.hasOwn(SENSOR_TYPES, sensor) ? sensorTypeInfo(sensor as SensorType) : null;
  if (info?.channel) return getParameterValue(message, CHANNEL_NAMES[info.channel]);

  const name = info && units?.types[sensor]?.[0];
  if (name) {
    const value = sensorReader(message, units.definitions).read(name);
    if (typeof value === 'number' || typeof value === 'boolean') return value;
  }
  return getParameterValue(message, sensor);
}

export function sensorNumber(
  message: NormalizedMessage,
  sensor: string,
  units?: UnitSensors
): number | null {
  const value = sensorValue(message, sensor, units);
  return typeof value === 'boolean' ? Number(value) : value;
}
