import { DRIVING_SCORE_REPORT_COLUMNS, VIOLATIONS_REPORT_COLUMNS } from './drivingTypes.js';
import { sensorColumnsOf } from './eventSensorColumns.js';
import { criterionColumnsOf } from './layout.js';
import { MAINTENANCE_REPORT_COLUMNS } from './maintenanceTypes.js';
import { statColumnOf } from './sensorStatColumns.js';
import {
  type ColumnDefinition,
  EVENTS_REPORT_COLUMNS,
  OBJECTS_REPORT_COLUMNS,
  type Report,
} from './types.js';

/**
 * Column keys saved configs still name, mapped to the column now in their
 * place. `avgSpeed` was an objects column that was never computed, and gave
 * its slot to `ecoScore`; an old selection naming it would otherwise silently
 * lose that column, and one naming only it would select nothing — and so
 * print no columns at all.
 */
const RENAMED_COLUMNS: Record<string, string> = { avgSpeed: 'ecoScore' };

/**
 * Select the column definitions for a report, optionally filtered to a subset.
 *
 * Shared by the CSV/Excel exporter and the PDF exporter so that neither keeps
 * its own copy of this logic.
 */
export function getColumns(report: Report, selectedColumns?: string[]): ColumnDefinition[] {
  const allColumns =
    report.type === 'OBJECTS'
      ? OBJECTS_REPORT_COLUMNS
      : report.type === 'DRIVING_SCORE'
        ? DRIVING_SCORE_REPORT_COLUMNS
        : report.type === 'VIOLATIONS'
          ? VIOLATIONS_REPORT_COLUMNS
          : report.type === 'MAINTENANCE'
            ? MAINTENANCE_REPORT_COLUMNS
            : EVENTS_REPORT_COLUMNS;

  // A Driving Score report also has a column trio per criterion that
  // occurred — the screen's `count · magnitude (cost)` cell, as numbers.
  // They come with the rest, or with the `criteria` key when a selection
  // names it.
  // An events report likewise has a column per sensor its events captured,
  // with the rest or with the `sensors` key.
  const criterionColumns = report.type === 'DRIVING_SCORE' ? criterionColumnsOf(report) : [];
  const sensorColumns = report.type === 'EVENTS' ? sensorColumnsOf(report) : [];
  // Sensor statistics have a vehicle and the report's period as their window;
  // no other grouping does, so the keys are not columns there.
  const statColumns = report.type === 'OBJECTS' && report.config.rowGroupBy === 'VEHICLE';

  if (!selectedColumns || selectedColumns.length === 0) {
    return [...allColumns, ...criterionColumns, ...sensorColumns];
  }

  const definitions = new Map(
    [...allColumns, ...criterionColumns, ...sensorColumns].map((col) => [col.key, col])
  );
  return selectedColumns.flatMap((key) => {
    if (key === 'criteria') return criterionColumns;
    if (key === 'sensors') return sensorColumns;
    if (statColumns) {
      const stat = statColumnOf(key);
      if (stat) return [stat];
    }
    const column = definitions.get(RENAMED_COLUMNS[key] ?? key);
    return column ? [column] : [];
  });
}

/**
 * How a numeric value should be rendered. The CSV/Excel exporter emits a plain
 * `toString()` while the PDF exporter emits a localized, thousands-separated
 * string. Everything else (dates, objects, null handling) is identical.
 */
type NumberStyle = 'plain' | 'localized';

export interface FormatReportValueOptions {
  /** Numeric rendering style. Defaults to `'plain'`. */
  numberStyle?: NumberStyle;
}

/**
 * Format a single report cell value for export.
 *
 * Preserves the exact output of the previous `formatCsvValue` (numberStyle
 * `'plain'`) and PDF `formatValue` (numberStyle `'localized'`) helpers.
 */
export function formatReportValue(
  value: unknown,
  format?: string,
  options: FormatReportValueOptions = {}
): string {
  const { numberStyle = 'plain' } = options;

  if (value === null || value === undefined) {
    return '';
  }

  if (format === 'datetime' && value instanceof Date) {
    return value.toISOString().replace('T', ' ').slice(0, 19);
  }

  if (format === 'date' && value instanceof Date) {
    return value.toISOString().split('T')[0];
  }

  if (format === 'number' && typeof value === 'number') {
    return numberStyle === 'localized'
      ? value.toLocaleString('en-US', { maximumFractionDigits: 2 })
      : value.toString();
  }

  if (typeof value === 'object') {
    return JSON.stringify(value);
  }

  return String(value);
}
