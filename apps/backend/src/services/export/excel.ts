import ExcelJS from 'exceljs';

/**
 * Shared, parameterized Excel (xlsx) builder.
 *
 * Backed by the common ExcelJS setup (workbook metadata, keyed columns, header
 * styling, frozen header). Optional features used by the richer reports exporter
 * - per-column number formats, a styled totals row, and cell borders - are
 * driven by options so each call site reproduces its current workbook exactly.
 */

export interface ExcelColumn {
  key: string;
  label: string;
  width?: number;
  /** Numeric/temporal formatting hint used when {@link BuildExcelOptions.applyNumberFormats} is set. */
  format?: 'text' | 'number' | 'date' | 'datetime' | 'duration';
}

interface ExcelTotalsRow {
  /** Pre-built data object keyed by column key. */
  data: Record<string, unknown>;
  /** Solid fill colour (ARGB) for the totals row. */
  fillArgb: string;
}

export interface BuildExcelOptions {
  /** Worksheet tab name. */
  sheetName: string;
  /** Default column width when a column omits `width`. Defaults to 16. */
  defaultWidth?: number;
  /** Header row solid fill colour (ARGB). */
  headerFillArgb: string;
  /** Apply per-column number/date formats from {@link ExcelColumn.format}. */
  applyNumberFormats?: boolean;
  /** Add thin borders to every cell. */
  addBorders?: boolean;
  /** Optional styled totals row appended after the data rows. */
  totalsRow?: ExcelTotalsRow;
}

/**
 * Build an xlsx workbook buffer from rows + columns.
 */
export async function buildExcel<C extends ExcelColumn = ExcelColumn>(
  rows: Array<Record<string, unknown>>,
  columns: C[],
  options: BuildExcelOptions
): Promise<Buffer> {
  const {
    sheetName,
    defaultWidth = 16,
    headerFillArgb,
    applyNumberFormats = false,
    addBorders = false,
    totalsRow,
  } = options;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Routly';
  workbook.created = new Date();

  const worksheet = workbook.addWorksheet(sheetName);
  worksheet.columns = columns.map((col) => ({
    header: col.label,
    key: col.key,
    width: col.width ?? defaultWidth,
  }));

  // Style header row: bold white text on a solid fill.
  const headerRow = worksheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: headerFillArgb },
  };

  for (const row of rows) {
    const rowData: Record<string, unknown> = {};
    for (const col of columns) {
      rowData[col.key] = row[col.key];
    }
    worksheet.addRow(rowData);
  }

  if (totalsRow) {
    const rowData: Record<string, unknown> = {};
    for (const col of columns) {
      rowData[col.key] = totalsRow.data[col.key];
    }
    const addedTotals = worksheet.addRow(rowData);
    addedTotals.font = { bold: true };
    addedTotals.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: totalsRow.fillArgb },
    };
  }

  if (applyNumberFormats) {
    for (let colIndex = 0; colIndex < columns.length; colIndex++) {
      const col = columns[colIndex];
      const excelCol = worksheet.getColumn(colIndex + 1);

      if (col.format === 'number') {
        excelCol.numFmt = '#,##0.00';
      } else if (col.format === 'datetime') {
        excelCol.numFmt = 'yyyy-mm-dd hh:mm:ss';
      } else if (col.format === 'date') {
        excelCol.numFmt = 'yyyy-mm-dd';
      }
    }
  }

  if (addBorders) {
    worksheet.eachRow((row, _rowNumber) => {
      row.eachCell((cell) => {
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' },
        };
      });
    });
  }

  worksheet.views = [{ state: 'frozen', ySplit: 1 }];

  const buffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(buffer as ArrayBuffer);
}
