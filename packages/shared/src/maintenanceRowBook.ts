import { fromCents, type PricedItem, per1000km, splitCents, toCents } from './maintenanceMoney.js';

/**
 * How the MAINTENANCE report's rows are kept while records are counted into
 * them: one row per group and currency, money in cents until `finish`.
 *
 * The backend report and the demo's mock build the same rows; they differ
 * only in what names a row (`groupKey`/`groupLabel` there, `id`/`name` in the
 * demo's wire shape), so that part is the `Identity` type parameter.
 */

export interface MaintenanceRowFigures {
  vehicleId: string | null;
  vehicleName: string | null;
  plateNumber: string | null;
  /** Who logged the work (the DRIVER grouping), not who drives the vehicle. */
  driverName: string | null;
  date: string | null;
  /** ISO 4217; null on a row with no spend to name one for. */
  currency: string | null;
  plans: number | null;
  overdue: number | null;
  dueSoon: number | null;
  records: number;
  distanceKm: number | null;
  costTotal: number;
  costParts: number;
  costLabour: number;
  costPer1000km: number | null;
}

export interface SpendRecord {
  cost: unknown;
  currency: string;
  items: PricedItem[];
}

export type RowSeed<Identity extends object> = Partial<MaintenanceRowFigures> & Identity;
export type BookRow<Identity extends object> = MaintenanceRowFigures & Identity;

export function blankMaintenanceRow<Identity extends object>(
  seed: RowSeed<Identity>
): BookRow<Identity> {
  return {
    vehicleId: null,
    vehicleName: null,
    plateNumber: null,
    driverName: null,
    date: null,
    currency: null,
    plans: 0,
    overdue: 0,
    dueSoon: 0,
    records: 0,
    distanceKm: 0,
    costTotal: 0,
    costParts: 0,
    costLabour: 0,
    costPer1000km: null,
    ...seed,
  };
}

export class MaintenanceRowBook<Identity extends object> {
  /** Rows per group, the group's first row first. */
  private readonly groups = new Map<string, BookRow<Identity>[]>();

  constructor(private readonly keyOf: (seed: Identity) => string) {}

  /** The group's first row, made from the seed if the group is new. */
  group(seed: RowSeed<Identity>): BookRow<Identity> {
    const key = this.keyOf(seed);
    const rows = this.groups.get(key);
    if (rows) return rows[0];
    const row = blankMaintenanceRow(seed);
    this.groups.set(key, [row]);
    return row;
  }

  /**
   * Counts a record into its group's row for the record's currency. The
   * group's first row takes the first currency it sees; another currency
   * opens a row of its own, which leaves the group's non-money figures
   * blank and keeps its kilometres only to divide by.
   */
  add(seed: RowSeed<Identity>, record: SpendRecord): void {
    const first = this.group(seed);
    const rows = this.groups.get(this.keyOf(seed)) as BookRow<Identity>[];
    if (first.currency === null) first.currency = record.currency;
    let row = rows.find((candidate) => candidate.currency === record.currency);
    if (!row) {
      row = blankMaintenanceRow({
        ...seed,
        currency: record.currency,
        plans: null,
        overdue: null,
        dueSoon: null,
        distanceKm: null,
      });
      rows.push(row);
    }
    row.records += 1;
    row.costTotal += toCents(record.cost);
    const split = splitCents(record.items);
    row.costParts += split.parts;
    row.costLabour += split.labour;
  }

  /** Every row, money back in currency units, cost per 1000 km worked out. */
  finish(): BookRow<Identity>[] {
    const out: BookRow<Identity>[] = [];
    for (const rows of this.groups.values()) {
      const driven = rows[0].distanceKm ?? 0;
      for (const row of rows) out.push(settle(row, driven));
    }
    return out;
  }
}

/** Takes a row whose money is still in cents. */
function settle<Row extends MaintenanceRowFigures>(row: Row, driven: number): Row {
  return {
    ...row,
    costTotal: fromCents(row.costTotal),
    costParts: fromCents(row.costParts),
    costLabour: fromCents(row.costLabour),
    costPer1000km: per1000km(row.costTotal, driven),
  };
}

const sum = (values: Array<number | null>) => values.reduce<number>((a, b) => a + (b ?? 0), 0);

/**
 * One totals row per currency, summed in cents from the finished rows. The
 * figures that are not money go on the first totals row only, the same rule
 * the data rows follow; each currency's cost per 1000 km divides by the
 * kilometres of the whole selection. `totalIdentity` names a currency's row.
 */
export function maintenanceCurrencyTotals<Identity extends object>(
  rows: BookRow<Identity>[],
  totalIdentity: (currency: string | null) => Identity
): BookRow<Identity>[] {
  const distanceKm = sum(rows.map((row) => row.distanceKm));
  const currencies = [...new Set(rows.map((row) => row.currency))]
    .filter((currency): currency is string => currency !== null)
    .sort();
  const keys = currencies.length > 0 ? currencies : [null];
  return keys.map((currency, index) => {
    const mine = rows.filter((row) => row.currency === currency);
    const total = blankMaintenanceRow<Identity>({
      ...totalIdentity(currency),
      currency,
      plans: index === 0 ? sum(rows.map((row) => row.plans)) : null,
      overdue: index === 0 ? sum(rows.map((row) => row.overdue)) : null,
      dueSoon: index === 0 ? sum(rows.map((row) => row.dueSoon)) : null,
      distanceKm: index === 0 ? distanceKm : null,
      records: sum(mine.map((row) => row.records)),
      costTotal: sum(mine.map((row) => toCents(row.costTotal))),
      costParts: sum(mine.map((row) => toCents(row.costParts))),
      costLabour: sum(mine.map((row) => toCents(row.costLabour))),
    });
    return settle(total, distanceKm);
  });
}
