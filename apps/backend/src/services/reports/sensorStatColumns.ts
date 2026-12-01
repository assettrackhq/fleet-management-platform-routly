import type { PrismaClient } from '@prisma/client';
import {
  parseSensorStatKey,
  SENSOR_STAT_COLUMNS,
  SENSOR_TYPES,
  type SensorStatKey,
  type SensorType,
} from '@routly/shared';
import type { FastifyBaseLogger } from 'fastify';
import type { TelemetryStore } from 'fleet-telematics-engine';
import { sensorStatistics } from '../sensors/statistics/index.js';
import type { ColumnDefinition, Report, ReportConfig } from './types.js';

/**
 * Sensor statistics as report columns (#266).
 *
 * `stat.<sensor type>.<statistic>` names one figure over a row's report
 * window. Only an OBJECTS report grouped by VEHICLE has such a window: its row
 * is a vehicle, and the period is the report's own `from`..`to`.
 */

export interface SensorStatDeps {
  prisma: PrismaClient;
  telemetry?: TelemetryStore;
  log?: FastifyBaseLogger;
}

const STAT_PREFIX = 'stat.';

/** A report column key: the catalogue's `<type>.<statistic>` behind the prefix. */
type SensorStatColumn = `stat.${SensorStatKey}`;

/** Every statistic the tables can add as a column, prefixed for a report. */
export const SENSOR_STAT_COLUMN_KEYS: readonly SensorStatColumn[] = SENSOR_STAT_COLUMNS.map(
  (key) => `${STAT_PREFIX}${key}` as SensorStatColumn
);

const COLUMN_KEYS = new Set<string>(SENSOR_STAT_COLUMN_KEYS);

/** `fuel_level` reads `Fuel level`, matching the events sensor columns. */
function typeLabel(type: SensorType): string {
  const words = type.replace(/_/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

function labelOf(key: SensorStatKey): string {
  const parsed = parseSensorStatKey(key);
  if (!parsed) return key;
  // A time-on figure is seconds of an on/off state, as the statistics service answers it.
  const unit =
    parsed.statistic === 'timeOn' ? 's' : (SENSOR_TYPES[parsed.type] as { unit?: string }).unit;
  const statistic = parsed.statistic === 'timeOn' ? 'time on' : parsed.statistic;
  return `${typeLabel(parsed.type)}: ${statistic}${unit ? ` (${unit})` : ''}`;
}

/** The catalogue key behind a report column key. */
function statKeyOf(column: SensorStatColumn): SensorStatKey {
  return column.slice(STAT_PREFIX.length) as SensorStatKey;
}

const DEFINITIONS = new Map<string, ColumnDefinition>(
  SENSOR_STAT_COLUMN_KEYS.map(
    (column) =>
      [
        column,
        { key: column, label: labelOf(statKeyOf(column)), width: 16, format: 'number' },
      ] as const
  )
);

/** The definition for a catalogue statistic column, or undefined for anything else. */
export function statColumnOf(key: string): ColumnDefinition | undefined {
  return COLUMN_KEYS.has(key) ? DEFINITIONS.get(key) : undefined;
}

/** The catalogue statistic columns among `columns`, de-duplicated, in their order. */
export function statColumnKeys(columns: readonly string[]): SensorStatColumn[] {
  const seen = new Set<string>();
  const keys: SensorStatColumn[] = [];
  for (const key of columns) {
    if (!COLUMN_KEYS.has(key) || seen.has(key)) continue;
    seen.add(key);
    keys.push(key as SensorStatColumn);
  }
  return keys;
}

/**
 * Spread each row's sensor statistics into flat `stat.<type>.<statistic>` keys.
 *
 * One `sensorStatistics` call covers every row. It reads the units' sensors in
 * one query, then groups the rows' windows into batches and asks the store
 * once per batch (50 windows each). The store queries are therefore
 * ceil(rows × distinct sensor types / 50), plus that one unit query — and at
 * most one mapping-ladder query for units without their own sensor list. Never
 * one per row. A report with no stat columns returns before reading anything.
 */
export async function withSensorStats(
  deps: SensorStatDeps,
  report: Report,
  config: ReportConfig
): Promise<Report> {
  if (report.type !== 'OBJECTS' || config.rowGroupBy !== 'VEHICLE') return report;
  const columns = statColumnKeys(config.columns);
  if (columns.length === 0 || report.rows.length === 0) return report;

  if (!deps.telemetry) {
    deps.log?.warn(
      { reportType: config.reportType },
      'Sensor statistics requested but telemetry is unavailable'
    );
    return report;
  }

  const stats = await sensorStatistics(
    { prisma: deps.prisma, telemetry: deps.telemetry, log: deps.log },
    report.rows.map((row) => ({
      id: row.groupKey,
      vehicleId: row.vehicleId ?? row.groupKey,
      from: config.from,
      to: config.to,
    })),
    columns.map(statKeyOf)
  );

  for (const row of report.rows) {
    const values = stats.get(row.groupKey);
    const flat = row as unknown as Record<string, unknown>;
    for (const column of columns) flat[column] = values?.[statKeyOf(column)]?.value ?? null;
  }
  return report;
}
