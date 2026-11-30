import {
  buildCsv as buildSharedCsv,
  quoteCsvField,
  stringifyCsvValue,
} from '../../services/export/csv.js';
import { buildExcel as buildSharedExcel } from '../../services/export/excel.js';

export interface ExportColumn {
  key: string;
  label: string;
  width?: number;
}

/**
 * Fuel CSV export: `;`-separated, header double-quote wrapped. Data cells are
 * double-quote wrapped (objects JSON-stringified) EXCEPT null/undefined which
 * are emitted as a bare empty cell (no quotes) - matching the original escape.
 */
export function buildCsv(rows: Array<Record<string, unknown>>, columns: ExportColumn[]): string {
  return buildSharedCsv(rows, columns, {
    escapeCell: (value) =>
      value === null || value === undefined ? '' : quoteCsvField(stringifyCsvValue(value)),
  });
}

/**
 * Fuel Excel export: keyed columns (default width 16), bold-white header on a
 * dark-blue fill, frozen header row. No totals/number formats/borders.
 */
export function buildExcel(
  sheetName: string,
  rows: Array<Record<string, unknown>>,
  columns: ExportColumn[]
): Promise<Buffer> {
  return buildSharedExcel(rows, columns, {
    sheetName,
    defaultWidth: 16,
    headerFillArgb: 'FF1F4B99',
  });
}
