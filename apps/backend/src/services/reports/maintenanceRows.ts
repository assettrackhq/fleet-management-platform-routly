import { type BookRow, MaintenanceRowBook, maintenanceCurrencyTotals } from '@routly/shared';
import type { MaintenanceReportRow } from './maintenanceTypes.js';

/**
 * The MAINTENANCE report's rows are kept by `@routly/shared`, which the demo's
 * mock handlers use too; this only names a row by `groupKey` and `groupLabel`.
 */

export interface RowIdentity {
  groupKey: string;
  groupLabel: string;
}

// The shared row is the report's row field for field; the check is the type.
const asReportRows = (rows: BookRow<RowIdentity>[]): MaintenanceReportRow[] => rows;

export class RowBook extends MaintenanceRowBook<RowIdentity> {
  constructor() {
    super((seed) => seed.groupKey);
  }
}

export function currencyTotals(rows: MaintenanceReportRow[]): MaintenanceReportRow[] {
  return asReportRows(
    maintenanceCurrencyTotals(rows, (currency) => ({
      groupKey: `TOTAL:${currency ?? ''}`,
      groupLabel: 'Total',
    }))
  );
}
