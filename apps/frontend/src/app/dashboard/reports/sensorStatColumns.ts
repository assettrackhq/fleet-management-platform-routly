import { parseSensorStatKey, SENSOR_STAT_COLUMNS, type SensorStatKey } from '@routly/shared';
import type { RowGroupBy } from './types';

/**
 * Sensor statistics are report columns named `stat.<sensor type>.<statistic>`,
 * stored beside the metric ids in a template's `columns`. The server offers
 * them only to an objects report grouped by vehicle: its row is a vehicle, and
 * the report's period is the window the figure is read over.
 */
const PREFIX = 'stat.';
const KNOWN = new Set<string>(SENSOR_STAT_COLUMNS);

export function offersSensorStats(reportType: string, rowGroupBy: RowGroupBy): boolean {
  return reportType === 'OBJECTS' && rowGroupBy === 'vehicle';
}

export function sensorStatColumn(key: SensorStatKey): string {
  return `${PREFIX}${key}`;
}

/** A saved column list, split back into the metric ids and the sensor statistics. */
export function splitColumns(columns: readonly string[]): {
  metrics: string[];
  stats: SensorStatKey[];
} {
  const metrics: string[] = [];
  const stats: SensorStatKey[] = [];
  for (const column of columns) {
    const key = column.startsWith(PREFIX) ? column.slice(PREFIX.length) : null;
    if (key === null) metrics.push(column);
    else if (KNOWN.has(key)) stats.push(key as SensorStatKey);
  }
  return { metrics, stats };
}

/** The catalogue's statistics grouped under their sensor, in catalogue order. */
export function sensorStatGroups(): { type: string; keys: SensorStatKey[] }[] {
  const groups = new Map<string, SensorStatKey[]>();
  for (const key of SENSOR_STAT_COLUMNS) {
    const type = parseSensorStatKey(key)?.type;
    if (type) groups.set(type, [...(groups.get(type) ?? []), key]);
  }
  return [...groups].map(([type, keys]) => ({ type, keys }));
}
