import type { ParseKeys, TFunction } from 'i18next';
import { localizeUnit } from './formatters';
import { formatNumber } from './locale';

/**
 * Channel key to translation key, for every telemetry channel the API can
 * offer. Shared by the fleet table and the vehicle card so a channel is named
 * the same way in both.
 *
 * A channel with no entry falls back to its own key: the server decides the
 * channel set, so a new one must show up as a readable header rather than as a
 * blank column or a crash.
 */
const SENSOR_LABELS: Record<string, ParseKeys> = {
  speed: 'fleet.sensors.speed',
  ignition: 'fleet.sensors.ignition',
  fuelLevel: 'fleet.sensors.fuelLevel',
  mileage: 'fleet.sensors.mileage',
  externalVoltage: 'fleet.sensors.externalVoltage',
  batteryVoltage: 'fleet.sensors.batteryVoltage',
  gsmSignal: 'fleet.sensors.gsmSignal',
  satellites: 'fleet.sensors.satellites',
  hdop: 'fleet.sensors.hdop',
  altitude: 'fleet.sensors.altitude',
};

export function sensorLabel(t: TFunction, key: string): string {
  const translationKey = SENSOR_LABELS[key];
  return translationKey ? t(translationKey) : key;
}

/** Formats a reading with its unit; booleans read as words, blanks as a dash. */
export function formatSensorValue(
  t: TFunction,
  value: number | boolean | null | undefined,
  channel: { unit: string | null; precision: number }
): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'boolean') return value ? t('common.on') : t('common.off');
  const number = formatNumber(value, {
    minimumFractionDigits: channel.precision,
    maximumFractionDigits: channel.precision,
  });
  return channel.unit ? `${number} ${localizeUnit(channel.unit)}` : number;
}
