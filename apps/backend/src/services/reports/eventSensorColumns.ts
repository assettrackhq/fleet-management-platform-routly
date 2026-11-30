import { CAPTURABLE_SENSOR_TYPES, capturedSensorValuesOf, type SensorType } from '@routly/shared';
import type { ColumnDefinition, EventsReport } from './types.js';

/**
 * The sensor values events captured at their moment (#267), as columns of the
 * events report: one per sensor type that any row carries, in catalogue
 * order, so a file of harsh brakes that captured speed and load gets exactly
 * those two. An on/off sensor exports 1 or 0.
 */

/** The flat key a captured sensor is exported under. */
const sensorKey = (type: SensorType) => `sensor.${type}`;

/** `fuel_level` reads `Fuel level`: the export's headers are English, like its other columns. */
const label = (type: SensorType) => {
  const words = type.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
};

export function sensorColumnsOf(report: EventsReport): ColumnDefinition[] {
  const units = new Map<SensorType, string | null>();
  for (const row of report.rows) {
    for (const [type, value] of Object.entries(capturedSensorValuesOf(row.data) ?? {})) {
      const known = units.get(type as SensorType);
      if (!known) units.set(type as SensorType, value?.unit ?? null);
    }
  }
  return CAPTURABLE_SENSOR_TYPES.filter((type) => units.has(type)).map((type) => {
    const unit = units.get(type);
    return {
      key: sensorKey(type),
      label: unit ? `${label(type)} (${unit})` : label(type),
      width: 14,
      format: 'number' as const,
    };
  });
}

/** An events row with its captured values spread into flat keys. */
export function withSensorCells(row: Record<string, unknown>): Record<string, unknown> {
  const captured = capturedSensorValuesOf(row.data);
  if (!captured) return row;
  const flat: Record<string, unknown> = { ...row };
  for (const [type, value] of Object.entries(captured)) {
    flat[sensorKey(type as SensorType)] = value?.value ?? null;
  }
  return flat;
}
