import { type BookRow, MaintenanceRowBook, maintenanceCurrencyTotals } from '@routly/shared';

/**
 * The maintenance report's row arithmetic is the backend's: `RowBook` and
 * `currencyTotals` come from `@routly/shared`, so the demo's rows cannot drift
 * from the real report's. Only the wire naming differs here: a row is `id` and
 * `name`, where the backend's in-memory row says `groupKey` and `groupLabel`.
 */

export interface RowIdentity {
  id: string;
  name: string;
}

export type ReportRow = BookRow<RowIdentity>;

export class RowBook extends MaintenanceRowBook<RowIdentity> {
  constructor() {
    super((seed) => seed.id);
  }
}

export function currencyTotals(rows: ReportRow[]): ReportRow[] {
  return maintenanceCurrencyTotals(rows, (currency) => ({
    id: `TOTAL:${currency ?? ''}`,
    name: 'Total',
  }));
}
