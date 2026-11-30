import { metricsOf, type ReportRow } from './objectMetrics';
import { sourcesOf } from './objectSources';

/**
 * The OBJECTS report (`services/reports/objects.ts`): per row, what its trips
 * drove and the events that happened on them.
 *
 * Speeding and harsh counts are the driving violations of the row's trips, eco
 * score the mean of those trips' eco scores, idling the plan's idle intervals
 * after them, fills and drains the simulated tanks' events in the window. They
 * were drawn afresh on every request, so the same report run twice disagreed
 * with itself. A trailer has no engine and no tank: its own row reports no
 * idle, fuel or eco figure at all rather than zeros.
 */

function distanceWeighted(rows: ReportRow[]): number | null {
  const scored = rows.filter((row) => row.drivingScore !== null && row.totalDistance > 0);
  const distance = scored.reduce((a, row) => a + row.totalDistance, 0);
  if (distance === 0) return null;
  return Math.round(
    scored.reduce((a, row) => a + (row.drivingScore ?? 0) * row.totalDistance, 0) / distance
  );
}

/** Not always sums: top speed is a max, eco is weighted by trips, as `calculateTotals` does. */
function totalsFor(rows: ReportRow[]): Record<string, number | null> {
  const sum = (key: keyof ReportRow) => rows.reduce((total, row) => total + Number(row[key]), 0);
  const scored = rows.filter((row) => row.ecoScore !== null && row.tripCount > 0);
  const ecoTrips = scored.reduce((a, row) => a + row.tripCount, 0);
  const totalDistance = Math.round(sum('totalDistance'));
  return {
    tripCount: sum('tripCount'),
    totalDistance,
    speedingCount: sum('speedingCount'),
    harshAccelerationCount: sum('harshAccelerationCount'),
    harshBrakingCount: sum('harshBrakingCount'),
    harshCorneringCount: sum('harshCorneringCount'),
    idleCount: sum('idleCount'),
    totalIdleDuration: sum('totalIdleDuration'),
    fuelFillCount: sum('fuelFillCount'),
    fuelDrainCount: sum('fuelDrainCount'),
    maxSpeed: rows.reduce((fastest, row) => Math.max(fastest, row.maxSpeed), 0),
    // Rows are scored on their own cost, which a total cannot recover; weight by distance.
    drivingScore: distanceWeighted(rows),
    ecoScore: ecoTrips
      ? Math.round(
          (scored.reduce((a, row) => a + (row.ecoScore ?? 0) * row.tripCount, 0) / ecoTrips) * 100
        ) / 100
      : null,
  };
}

/** A generated OBJECTS report, each row narrowed to the `columns` asked, as the server does. */
export function reportResponse(body: {
  reportType?: string;
  rowGroupBy?: string;
  columns?: string[];
  from?: string;
  to?: string;
}) {
  const rowGroupBy = body.rowGroupBy ?? 'VEHICLE';
  const everyMetric = sourcesOf(rowGroupBy, body.from ?? '', body.to ?? '').map(metricsOf);
  // No columns means a caller that wants the lot.
  const wanted = body.columns?.filter((column) => column in everyMetric[0]) ?? [];
  const rows = wanted.length
    ? everyMetric.map((row) => ({
        id: row.id,
        name: row.name,
        ...Object.fromEntries(wanted.map((column) => [column, row[column as keyof ReportRow]])),
      }))
    : everyMetric;
  return {
    reportType: body.reportType ?? 'OBJECTS',
    rowGroupBy,
    from: body.from ?? new Date().toISOString(),
    to: body.to ?? new Date().toISOString(),
    generatedAt: new Date().toISOString(),
    rows,
    totals: totalsFor(everyMetric),
    totalCount: rows.length,
  };
}
