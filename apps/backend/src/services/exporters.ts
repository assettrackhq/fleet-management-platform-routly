import { buildCsv, quoteCsvField } from './export/csv.js';
import { buildExcel } from './export/excel.js';
import {
  type ColumnDefinition,
  formatReportValue,
  getColumns,
  type Report,
  reportRows,
  reportTitle,
  reportTotals,
} from './reports/index.js';

export interface ExportConfig {
  columns?: string[];
  includeHeader?: boolean;
}

/**
 * Collect the data rows (and, for reports that sum, the totals row) as plain
 * records keyed by column key, in the order they should appear in the export.
 */
function getExportRows(report: Report): Array<Record<string, unknown>> {
  const totals = reportTotals(report);
  return totals ? [...reportRows(report), totals] : reportRows(report);
}

/**
 * Export report to CSV string.
 *
 * Output: `;`-separated, header labels and every cell wrapped in double quotes
 * (inner quotes doubled), values formatted with the plain number style.
 */
export function exportToCsv(report: Report, config: ExportConfig = {}): string {
  const { columns: selectedColumns, includeHeader = true } = config;
  const columns = getColumns(report, selectedColumns);
  const rows = getExportRows(report);

  const csv = buildCsv<ColumnDefinition>(rows, columns, {
    delimiter: ';',
    // Every cell (including empty/null) is wrapped in double quotes.
    escapeCell: (value, col) => quoteCsvField(formatReportValue(value, col.format)),
  });

  if (includeHeader) {
    return csv;
  }

  // Drop the header line to honour includeHeader: false.
  const newlineIndex = csv.indexOf('\n');
  return newlineIndex === -1 ? '' : csv.slice(newlineIndex + 1);
}

/**
 * Export report to Excel buffer.
 */
export async function exportToExcel(report: Report, config: ExportConfig = {}): Promise<Buffer> {
  const { columns: selectedColumns } = config;
  const columns = getColumns(report, selectedColumns);

  const totals = reportTotals(report);
  const totalsRow = totals ? { data: totals, fillArgb: 'FFE2EFDA' } : undefined;

  return buildExcel<ColumnDefinition>(reportRows(report), columns, {
    sheetName: reportTitle(report),
    defaultWidth: 15,
    headerFillArgb: 'FF4472C4',
    applyNumberFormats: true,
    addBorders: true,
    totalsRow,
  });
}
