import { DEMO_USER, vehicles } from '../../data';
import { logbook } from '../../timeline';
import { plans, records } from './data';
import { currencyTotals, RowBook } from './reportRows';
import { present } from './standing';

/**
 * The scheduled maintenance report, in the demo, built the way the backend's
 * `generateMaintenanceReport` builds it — from the demo's own plans, journal
 * and trips, so the report agrees with the plans, journal and costs screens:
 *
 * - per vehicle: every active vehicle (or one with work in the period), its
 *   enabled plans' standing, the kilometres its trips drove and its spend;
 * - per performer: who logged the work, spend only — plans and kilometres
 *   belong to vehicles, not to the person holding the pen;
 * - per day: spend, and the kilometres that day's trips drove.
 *
 * Spend is per currency, with one `TOTAL:<currency>` row each after the data.
 */

interface ReportBody {
  rowGroupBy?: string;
  from?: string;
  to?: string;
  vehicleIds?: string[];
  groupIds?: string[];
  driverIds?: string[];
  performerIds?: string[];
}

const has = (list: string[] | undefined, value: string | null | undefined) =>
  !list || list.length === 0 || (value != null && list.includes(value));

// note: the demo knows one user by name; the backend reads every author from
// the users table. Anyone else logs as "Unknown", as a deleted user would.
const AUTHORS = new Map([[DEMO_USER.id, DEMO_USER.name]]);

const TOTAL_KEYS = ['plans', 'overdue', 'dueSoon', 'records', 'distanceKm'] as const;

export function maintenanceReportResponse(body: ReportBody) {
  const rowGroupBy = body.rowGroupBy ?? 'VEHICLE';
  const from = body.from ?? new Date(0).toISOString();
  const to = body.to ?? new Date().toISOString();

  const scoped = vehicles.filter(
    (v) =>
      has(body.vehicleIds, v.id) && has(body.groupIds, v.groupId) && has(body.driverIds, v.driverId)
  );
  const vehicleIds = new Set(scoped.map((v) => v.id));
  const inPeriod = (at: string) => at >= from && at <= to;
  const work = records.filter(
    (r) =>
      vehicleIds.has(r.vehicleId) &&
      inPeriod(r.performedAt) &&
      has(body.performerIds, r.createdById)
  );
  const driven = logbook.filter((t) => vehicleIds.has(t.vehicleId) && inPeriod(t.startTime));

  const book = new RowBook();
  if (rowGroupBy === 'DATE') {
    // note: days are UTC here; the backend buckets them in the caller's zone.
    for (const trip of driven) {
      const day = trip.startTime.slice(0, 10);
      const row = book.group({ id: day, name: day, date: day });
      row.distanceKm = (row.distanceKm ?? 0) + trip.distance;
    }
    for (const record of work) {
      const day = record.performedAt.slice(0, 10);
      book.add({ id: day, name: day, date: day }, record);
    }
  } else if (rowGroupBy === 'DRIVER') {
    for (const record of work) {
      const name = record.createdById ? (AUTHORS.get(record.createdById) ?? null) : null;
      const id = record.createdById ?? 'unknown';
      book.add({ id, name: name ?? 'Unknown', driverName: name }, record);
    }
  } else {
    const withWork = new Set(work.map((r) => r.vehicleId));
    const seeds = new Map(
      scoped
        // A retired vehicle with nothing in the period is not worth a row.
        .filter((v) => v.isActive || withWork.has(v.id))
        .map((v) => [
          v.id,
          {
            id: v.id,
            name: v.name || v.plateNumber,
            vehicleId: v.id,
            vehicleName: v.name,
            plateNumber: v.plateNumber,
            distanceKm: driven
              .filter((t) => t.vehicleId === v.id)
              .reduce((km, t) => km + t.distance, 0),
          },
        ])
    );
    for (const seed of seeds.values()) book.group(seed);
    // A switched-off plan or a retired vehicle is not coming due.
    for (const plan of plans) {
      const seed = seeds.get(plan.vehicleId);
      const active = vehicles.find((v) => v.id === plan.vehicleId)?.isActive;
      if (!seed || !plan.isEnabled || !active) continue;
      const row = book.group(seed);
      const { status } = present(plan);
      row.plans = (row.plans ?? 0) + 1;
      if (status === 'OVERDUE') row.overdue = (row.overdue ?? 0) + 1;
      else if (status === 'DUE_SOON') row.dueSoon = (row.dueSoon ?? 0) + 1;
    }
    for (const record of work) {
      const seed = seeds.get(record.vehicleId);
      if (seed) book.add(seed, record);
    }
  }

  const rows = book.finish();
  if (rowGroupBy === 'DATE') rows.sort((a, b) => a.id.localeCompare(b.id));
  else rows.sort((a, b) => b.costTotal - a.costTotal);
  const totals = currencyTotals(rows);

  return {
    reportType: 'MAINTENANCE',
    rowGroupBy,
    from,
    to,
    generatedAt: new Date().toISOString(),
    rows: [...rows, ...totals],
    // The figures that add across currencies, as `toApiReport` sums them.
    totals: Object.fromEntries(
      TOTAL_KEYS.map((key) => [key, totals.reduce((acc, row) => acc + (row[key] ?? 0), 0)])
    ),
  };
}
