import { withSensorCells } from './eventSensorColumns.js';
import type { ColumnDefinition, DrivingScoreReport, Report } from './types.js';

/**
 * What every exporter needs to know about a report beyond its columns: what
 * it is called, its rows, and its totals row if it has one.
 *
 * Kept in one place because the CSV, Excel and PDF exporters must not each
 * decide this for themselves with `type === 'OBJECTS' ? … : <events>`: a
 * report type added later would fall into the events branch in all three — a
 * Driving Score file titled "Events Report" with its totals row dropped.
 */

const TITLES: Record<Report['type'], string> = {
  OBJECTS: 'Objects Report',
  EVENTS: 'Events Report',
  DRIVING_SCORE: 'Driving Score Report',
  VIOLATIONS: 'Violations Report',
  MAINTENANCE: 'Maintenance Report',
};

export function reportTitle(report: Report): string {
  return TITLES[report.type];
}

const CELL_PARTS = ['count', 'amount', 'cost'] as const;

/** The flat key a criterion's count, amount or cost is exported under. */
const criterionKey = (slug: string, part: (typeof CELL_PARTS)[number]) =>
  `criteria.${slug}.${part}`;

/** Count, amount (km or s, the report's metric) and cost per criterion. */
export function criterionColumnsOf(report: DrivingScoreReport): ColumnDefinition[] {
  const unit = report.meta.metric === 'duration' ? 's' : 'km';
  return report.criteria.flatMap(({ slug, name }) => [
    { key: criterionKey(slug, 'count'), label: name, width: 12, format: 'number' as const },
    {
      key: criterionKey(slug, 'amount'),
      label: `${name}, ${unit}`,
      width: 12,
      format: 'number' as const,
    },
    {
      key: criterionKey(slug, 'cost'),
      label: `${name}, cost`,
      width: 12,
      format: 'number' as const,
    },
  ]);
}

/** A Driving Score row with its criterion cells spread into flat keys. */
function flatten(row: Record<string, unknown>): Record<string, unknown> {
  const cells = (row.criteria ?? {}) as Record<string, Record<string, number>>;
  const flat: Record<string, unknown> = { ...row };
  for (const [slug, cell] of Object.entries(cells)) {
    for (const part of CELL_PARTS) flat[criterionKey(slug, part)] = cell[part];
  }
  return flat;
}

export function reportRows(report: Report): Array<Record<string, unknown>> {
  const rows = report.rows as unknown as Array<Record<string, unknown>>;
  if (report.type === 'DRIVING_SCORE') return rows.map(flatten);
  if (report.type === 'EVENTS') return rows.map(withSensorCells);
  // A maintenance file ends with a totals row per currency — one row per
  // currency is the point, so they ride as rows rather than as the single
  // totals row the other reports have.
  if (report.type === 'MAINTENANCE') {
    return [...rows, ...(report.totals as unknown as Array<Record<string, unknown>>)];
  }
  return rows;
}

/**
 * The totals row, for the reports that sum to one: objects and Driving Score.
 * Maintenance totals are a row per currency and travel in `reportRows`.
 */
export function reportTotals(report: Report): Record<string, unknown> | undefined {
  if (report.type === 'OBJECTS') return report.totals as unknown as Record<string, unknown>;
  if (report.type === 'DRIVING_SCORE') {
    return flatten(report.totals as unknown as Record<string, unknown>);
  }
  return undefined;
}
