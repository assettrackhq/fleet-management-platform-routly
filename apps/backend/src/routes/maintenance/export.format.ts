import { quoteCsvField, stringifyCsvValue } from '../../services/export/csv.js';

/** The journal file's columns, shared by the CSV, XLSX and PDF branches. */
export const COLUMNS = [
  { key: 'performedAt', label: 'Date', width: 20, format: 'datetime' as const },
  { key: 'vehicleName', label: 'Vehicle', width: 20 },
  { key: 'plateNumber', label: 'Plate', width: 12 },
  { key: 'performer', label: 'Performer', width: 20 },
  { key: 'name', label: 'Service', width: 28 },
  { key: 'odometerKm', label: 'Odometer (km)', width: 14, format: 'number' as const },
  { key: 'engineHours', label: 'Engine (h)', width: 12, format: 'number' as const },
  { key: 'cost', label: 'Cost', width: 12 },
  { key: 'currency', label: 'Currency', width: 10 },
  { key: 'vendor', label: 'Vendor', width: 20 },
  { key: 'notes', label: 'Notes', width: 30 },
];

export const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** A spreadsheet reads a cell starting with one of these as a formula. */
const FORMULA_LEAD = /^[=+\-@\t\r]/;

/**
 * One CSV cell. Text a user typed — a vendor, a note — is defused with a
 * leading apostrophe when a spreadsheet would run it (`=HYPERLINK(…)` in the
 * notes is CSV injection, OWASP's name for it). Dates are ISO 8601, not the
 * JSON of a Date, which the default stringifier quotes a second time.
 */
export function csvCell(value: unknown): string {
  if (value instanceof Date) return quoteCsvField(value.toISOString());
  const text = stringifyCsvValue(value);
  return quoteCsvField(typeof value === 'string' && FORMULA_LEAD.test(text) ? `'${text}` : text);
}
