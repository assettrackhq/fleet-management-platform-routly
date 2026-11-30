import type { ContentTable, TableCell } from 'pdfmake/interfaces';
import {
  formatReportValue,
  getColumns,
  type Report,
  reportRows,
  reportTotals,
} from '../reports/index.js';
import { columnLabel, type PdfStrings } from './i18n.js';
import { getTableLayout } from './styles.js';

/** The narrowest a declared column may get, as a share of the table. */
const MIN_PERCENT = 4;

/**
 * Declared column widths as percentages of the table that sum to exactly 100.
 *
 * Fifteen 'auto' columns do not fit landscape A4 — pdfmake clips them — so
 * the declared widths are relative weights, normalised to the page. A floor
 * keeps a narrow column legible, but rounding each share up to it on its own
 * pushed the sum past 100 (an all-column objects report came to about 106%)
 * and the table off the page. Floored columns are fixed first and the rest of
 * the page is shared by weight among the others; the last column absorbs the
 * rounding.
 */
function columnWidths(weights: number[]): string[] {
  if (weights.length === 0) return [];
  const floor = Math.min(MIN_PERCENT, 100 / weights.length);
  const floored = new Set<number>();
  let shares: number[] = [];
  for (;;) {
    const budget = 100 - floor * floored.size;
    const freeWeight = weights.reduce((sum, w, i) => (floored.has(i) ? sum : sum + w), 0) || 1;
    shares = weights.map((w, i) => (floored.has(i) ? floor : (budget * w) / freeWeight));
    const below = shares.findIndex((share, i) => !floored.has(i) && share < floor);
    if (below === -1) break;
    floored.add(below);
  }
  const rounded = shares.map((share) => Math.floor(share * 100) / 100);
  const rest = 100 - rounded.reduce((sum, share) => sum + share, 0);
  rounded[rounded.length - 1] += Math.round(rest * 100) / 100;
  return rounded.map((share) => `${Number(share.toFixed(2))}%`);
}

/** A table with no rows says so across its width, rather than printing a bare header. */
export function emptyTableRow(strings: PdfStrings, columnCount: number): TableCell[] {
  return [
    { text: strings.emptyTable, style: 'tableCell', colSpan: Math.max(columnCount, 1) },
    ...Array.from({ length: Math.max(columnCount - 1, 0) }, () => ({
      text: '',
      style: 'tableCell',
    })),
  ];
}

/**
 * The table of the reports without a layout of their own: objects, events and
 * maintenance. Emptiness is read from the data rows: an objects report always
 * sums to a totals row and a maintenance report to one per currency, and a
 * table holding only those totals would read as a result.
 */
export function buildDataTable(report: Report, strings: PdfStrings): ContentTable {
  const columns = getColumns(report, report.config.columns);
  // Russian headers where the reader's language has them; the CSV and XLSX
  // keep their English ones, which scripts key on.
  const headerRow = columns.map((col) => ({
    text: columnLabel(strings, report.type, col),
    style: 'tableHeader',
  }));
  const line = (row: Record<string, unknown>, style: string): TableCell[] =>
    columns.map((col) => ({
      text: formatReportValue(row[col.key], col.format, { numberStyle: 'localized' }),
      style,
    }));

  const totals = reportTotals(report);
  const body: TableCell[][] =
    report.rows.length === 0
      ? [emptyTableRow(strings, columns.length)]
      : [
          ...reportRows(report).map((row) => line(row, 'tableCell')),
          ...(totals ? [line(totals, 'totalsRow')] : []),
        ];

  return {
    table: {
      headerRows: 1,
      widths: columnWidths(columns.map((col) => col.width ?? 10)),
      body: [headerRow, ...body],
    },
    layout: getTableLayout(),
  };
}
