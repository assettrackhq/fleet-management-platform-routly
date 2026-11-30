/**
 * Shared, parameterized CSV builder.
 *
 * The codebase has several CSV exporters that DELIBERATELY differ in delimiter
 * and escaping (e.g. the trips export uses `,` with no quote-doubling, while the
 * reports/fuel exports use `;` with quote-doubling, and the fuel export emits a
 * BARE empty string for null cells instead of `""`). This builder takes the
 * cell/header escaping as functions so each call site reproduces its current
 * output byte-for-byte while sharing the row-assembly loop.
 */

export interface CsvColumn {
  key: string;
  label: string;
}

export interface BuildCsvOptions<C extends CsvColumn = CsvColumn> {
  /** Field separator. Defaults to `;`. */
  delimiter?: string;
  /**
   * Transform a raw cell value into its final (already-escaped) CSV text.
   * Defaults to: null/undefined -> `""`, object -> JSON.stringify, else String,
   * then wrapped in double quotes with inner quotes doubled.
   */
  escapeCell?: (value: unknown, column: C) => string;
  /**
   * Transform a header label into its final CSV text. Defaults to double-quote
   * wrapping with inner quotes doubled.
   */
  escapeHeader?: (label: string) => string;
}

/** Default value stringification: null/undefined -> '', object -> JSON, else String. */
export const stringifyCsvValue = (value: unknown): string => {
  if (value === null || value === undefined) return '';
  return typeof value === 'object' ? JSON.stringify(value) : String(value);
};

/** Default quoting: wrap in double quotes and double any inner quotes. */
export const quoteCsvField = (text: string): string => `"${text.replace(/"/g, '""')}"`;

const defaultEscapeCell = (value: unknown): string => quoteCsvField(stringifyCsvValue(value));

/**
 * Build a CSV document from rows + columns. Header is always the first line.
 */
export function buildCsv<C extends CsvColumn = CsvColumn>(
  rows: Array<Record<string, unknown>>,
  columns: C[],
  options: BuildCsvOptions<C> = {}
): string {
  const { delimiter = ';', escapeCell = defaultEscapeCell, escapeHeader = quoteCsvField } = options;

  const lines = [columns.map((col) => escapeHeader(col.label)).join(delimiter)];

  for (const row of rows) {
    const values = columns.map((col) => escapeCell(row[col.key], col));
    lines.push(values.join(delimiter));
  }

  return lines.join('\n');
}
