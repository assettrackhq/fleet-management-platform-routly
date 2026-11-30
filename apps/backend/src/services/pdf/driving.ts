import type { Content, ContentTable, TableCell } from 'pdfmake/interfaces';
import { dayKeyInTimezone, levelFor } from '../driving/score.js';
import {
  type ColumnDefinition,
  type DrivingScoreReport,
  formatReportValue,
  getColumns,
  reportRows,
  reportTotals,
  type ViolationsReport,
} from '../reports/index.js';
import { emptyTableRow } from './dataTable.js';
import type { PdfStrings } from './i18n.js';
import { getTableLayout } from './styles.js';

/**
 * The Driving Score and Violations PDFs: a header that says whose fleet,
 * which days, in which zone and by which metric; five KPI cards; and a table
 * whose scores are coloured by level.
 *
 * Level colours are the screen's — `text-success`, `text-primary`,
 * `text-warning`, `text-error` — at their light-theme values, which is the
 * theme paper is: a score reads the same green on the page as on the screen.
 */
const LEVEL_COLORS: Record<string, string> = {
  excellent: '#00792F',
  good: '#1F1F1F',
  average: '#8F5D00',
  poor: '#CD171E',
};

type DrivingReport = DrivingScoreReport | ViolationsReport;

const num = (value: number | null, digits = 1) =>
  value === null ? '—' : value.toLocaleString('en-US', { maximumFractionDigits: digits });

/** Period, zone, metric and organisation, with the days in the report's own zone. */
export function buildDrivingHeader(report: DrivingReport, strings: PdfStrings): Content {
  const timeZone = report.meta?.timeZone ?? report.config.timeZone ?? 'UTC';
  const from = dayKeyInTimezone(report.config.from, timeZone);
  const to = dayKeyInTimezone(new Date(report.config.to.getTime() - 1), timeZone);
  const lines = [
    report.meta?.organizationName
      ? `${strings.organisation}: ${report.meta.organizationName}`
      : null,
    `${strings.period}: ${from} — ${to}`,
    `${strings.timeZone}: ${timeZone}`,
    report.meta ? `${strings.metric}: ${strings.metricName[report.meta.metric]}` : null,
  ].filter((line): line is string => line !== null);

  return {
    stack: [
      { text: strings.title[report.type], style: 'subheader' },
      ...lines.map((text) => ({ text, style: 'companyInfo', margin: [0, 0, 0, 2] })),
    ],
    margin: [0, 0, 0, 8],
  } as Content;
}

/** The five fleet KPI cards, the average score coloured by its level. */
export function buildKpiCards(report: DrivingScoreReport, strings: PdfStrings): Content {
  const { kpis } = report;
  const bands = report.meta.bands;
  const avg = kpis.avgScore === null ? null : Math.round(kpis.avgScore);
  const avgViolators = kpis.avgScoreViolators === null ? null : Math.round(kpis.avgScoreViolators);
  const colorOf = (score: number | null) =>
    bands ? LEVEL_COLORS[levelFor(score, bands) ?? ''] : undefined;

  const cards: Array<{ label: string; value: string; color?: string }> = [
    { label: strings.kpi.avgScore, value: num(avg, 0), color: colorOf(avg) },
    {
      label: strings.kpi.avgScoreViolators,
      value: num(avgViolators, 0),
      color: colorOf(avgViolators),
    },
    { label: strings.kpi.violations, value: num(kpis.violations, 0) },
    { label: strings.kpi.violationsPer100km, value: num(kpis.violationsPer100km) },
    { label: strings.kpi.costPer100km, value: num(kpis.costPer100km) },
  ];

  return {
    columns: cards.map((card) => ({
      table: {
        widths: ['*'],
        body: [
          [
            {
              stack: [
                { text: card.label, style: 'kpiLabel' },
                { text: card.value, style: 'kpiValue', color: card.color },
              ],
              fillColor: '#F3F4F6',
            },
          ],
        ],
      },
      layout: 'noBorders',
    })),
    columnGap: 8,
    margin: [0, 0, 0, 10],
  } as Content;
}

const isBlank = (value: unknown) => value === null || value === undefined || value === '';

/**
 * Columns for the PDF table: the report's own, minus those empty in every row
 * (a driver report has no plate numbers), with the criterion trios folded
 * back into the screen's one `count · magnitude (cost)` cell — fifteen
 * extra numeric columns do not fit a landscape page.
 */
function pdfColumns(report: DrivingReport, rows: Array<Record<string, unknown>>) {
  // With no rows every column is blank; the header still says what was asked.
  const own = getColumns(report, report.config.columns).filter(
    (col) =>
      !col.key.startsWith('criteria.') &&
      (rows.length === 0 || rows.some((row) => !isBlank(row[col.key])))
  );
  const criteria = report.type === 'DRIVING_SCORE' ? report.criteria : [];
  return { own, criteria };
}

function criterionCell(row: Record<string, unknown>, slug: string): string {
  const cell = (row.criteria as Record<string, Record<string, number>> | undefined)?.[slug];
  if (!cell) return '';
  return `${cell.count} · ${num(cell.amount)} (${num(cell.cost)})`;
}

function valueCell(
  row: Record<string, unknown>,
  col: ColumnDefinition,
  strings: PdfStrings,
  style: string
): TableCell {
  const value = row[col.key];
  const level = typeof row.level === 'string' ? row.level : null;
  if (col.key === 'level' && level) {
    const text = strings.level[level as keyof PdfStrings['level']] ?? level;
    return { text, style, color: LEVEL_COLORS[level], bold: true };
  }
  if (col.key === 'score' && level) {
    return {
      text: formatReportValue(value, col.format),
      style,
      color: LEVEL_COLORS[level],
      bold: true,
    };
  }
  return { text: formatReportValue(value, col.format, { numberStyle: 'localized' }), style };
}

/** The table, totals row last, scores and levels in their level's colour. */
export function buildDrivingTable(report: DrivingReport, strings: PdfStrings): ContentTable {
  const rows = reportRows(report);
  // Emptiness is read from the data rows: a Driving Score report always sums
  // to a totals row, and a table of totals alone would read as a result.
  const totals = rows.length > 0 ? reportTotals(report) : undefined;
  const { own, criteria } = pdfColumns(report, totals ? [...rows, totals] : rows);

  const header: TableCell[] = [
    ...own.map((col) => ({ text: strings.columns[col.key] ?? col.label, style: 'tableHeader' })),
    ...criteria.map((c) => ({ text: c.name, style: 'tableHeader' })),
  ];
  const line = (row: Record<string, unknown>, style: string): TableCell[] => [
    ...own.map((col) => valueCell(row, col, strings, style)),
    ...criteria.map((c) => ({ text: criterionCell(row, c.slug), style })),
  ];

  return {
    table: {
      headerRows: 1,
      widths: header.map(() => 'auto'),
      body: [
        header,
        ...rows.map((row) => line(row, 'tableCell')),
        ...(totals ? [line({ ...totals, groupLabel: strings.total }, 'totalsRow')] : []),
        ...(rows.length === 0 ? [emptyTableRow(strings, header.length)] : []),
      ],
    },
    layout: getTableLayout(),
  };
}
