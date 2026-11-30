import { groups, vehicles } from '../data';
import { drivingDaily, drivingSummary, drivingViolations } from '../driving';
import { type breakdown, levelOf, scoreOf, UNASSIGNED } from '../driving/fixtures';
import { envelope, period, type ReportBody } from './shared';

/**
 * DRIVING_SCORE and VIOLATIONS reports in the backend's wire shape
 * (`routes/reports/utils.ts` `toApiReport`), read from the same fixtures the
 * driving screens use. Both came back as OBJECTS rows, which
 * left the driving previews with a name column and nothing else.
 */

interface Figures {
  trips: number;
  distanceKm: number;
  durationSec: number;
  violations: number;
  cost: number;
  criteria: ReturnType<typeof breakdown>;
}

/** A row scored from its summed figures, as the backend's `scoredRow` does. */
function scored(id: string, name: string, f: Figures, extra: Record<string, unknown> = {}) {
  const score = scoreOf(f.distanceKm, f.cost);
  const rate = f.distanceKm > 0 ? (100 * f.violations) / f.distanceKm : 0;
  return { id, name, ...extra, ...f, score, level: levelOf(score), rate };
}

function addInto(into: Figures, f: Figures) {
  into.trips += f.trips;
  into.distanceKm += f.distanceKm;
  into.durationSec += f.durationSec;
  into.violations += f.violations;
  into.cost += f.cost;
  for (const [slug, cell] of Object.entries(f.criteria)) {
    const mine = into.criteria[slug] ?? { count: 0, amount: 0, cost: 0 };
    into.criteria[slug] = {
      count: mine.count + cell.count,
      amount: mine.amount + cell.amount,
      cost: mine.cost + cell.cost,
    };
  }
}

const noFigures = (): Figures => ({
  trips: 0,
  distanceKm: 0,
  durationSec: 0,
  violations: 0,
  cost: 0,
  criteria: {},
});

function drivingScoreRows(body: ReportBody, rowGroupBy: string) {
  const { from, to } = period(body);
  const scope = { vehicleIds: body.vehicleIds, driverIds: body.driverIds };
  if (rowGroupBy === 'DATE') {
    // A day carries the distance of the trips begun in it, as the daily chart
    // does; it counts no trips. note: no trip count per day; add one from
    // `periodTrips` if the preview starts showing it.
    const feed = drivingViolations(from, to, scope);
    return drivingDaily(from, to, scope).map((day) => {
      const mine = feed.filter((v) => v.dateTime.slice(0, 10) === day.date);
      const f = noFigures();
      f.distanceKm = day.distanceKm;
      f.violations = mine.length;
      f.cost = mine.reduce((sum, v) => sum + v.cost, 0);
      return { ...scored(day.date, day.date, f), date: day.date };
    });
  }
  const by = rowGroupBy === 'DRIVER' ? 'driver' : 'vehicle';
  const rows = drivingSummary(by, from, to, scope).rows.map((r) => ({
    id: r.id,
    name: r.name ?? r.id,
    ...(by === 'vehicle'
      ? { vehicleId: r.id, vehicleName: r.name, plateNumber: r.extra.plateNumber }
      : { ...(r.id !== UNASSIGNED && { driverId: r.id }), driverName: r.name }),
    trips: r.trips,
    distanceKm: r.distanceKm,
    durationSec: r.durationSec,
    violations: r.violations,
    cost: r.cost,
    criteria: r.criteria,
    score: r.score,
    level: r.level,
    rate: r.rate,
  }));
  if (rowGroupBy !== 'VEHICLE_GROUP') return rows;
  // Vehicle rows folded into their groups, each group scored from its sums.
  const folded = new Map<string, Figures>();
  for (const row of rows) {
    const groupId = vehicles.find((v) => v.id === row.id)?.groupId ?? 'ungrouped';
    const sums = folded.get(groupId) ?? noFigures();
    addInto(sums, row);
    folded.set(groupId, sums);
  }
  return [...folded].map(([groupId, f]) => {
    const name = groups.find((g) => g.id === groupId)?.name ?? groupId;
    return scored(groupId, name, f, { groupId, groupName: name });
  });
}

export function drivingScoreReportResponse(body: ReportBody) {
  const rowGroupBy = body.rowGroupBy ?? 'VEHICLE';
  const rows = drivingScoreRows(body, rowGroupBy);
  const sums = noFigures();
  for (const row of rows) addInto(sums, row);
  const total = scored('TOTAL', 'Total', sums);
  // The JSON totals are figures only: the level is a word, criteria a table.
  const totals = {
    trips: total.trips,
    distanceKm: total.distanceKm,
    durationSec: total.durationSec,
    violations: total.violations,
    cost: total.cost,
    score: total.score,
    rate: total.rate,
  };
  return { ...envelope(body, rowGroupBy), rows, totals };
}

export function violationsReportResponse(body: ReportBody) {
  const { from, to } = period(body);
  const rows = drivingViolations(from, to, {
    vehicleIds: body.vehicleIds,
    driverIds: body.driverIds,
  })
    .filter((v) => !body.severities?.length || body.severities.includes(v.severity))
    .filter((v) => body.minValue === undefined || v.value >= body.minValue)
    .map((v) => ({
      id: v.id,
      name: v.criterion.name,
      vehicleId: v.vehicle.id,
      vehicleName: v.vehicle.name,
      plateNumber: vehicles.find((row) => row.id === v.vehicle.id)?.plateNumber ?? null,
      driverId: v.driver?.id ?? null,
      driverName: v.driver?.name ?? null,
      criterion: v.criterion.slug,
      criterionName: v.criterion.name,
      timestamp: v.dateTime,
      value: v.value,
      severity: v.severity,
      tier: v.tier,
      lat: v.from?.lat ?? null,
      lon: v.from?.lon ?? null,
    }));
  return { ...envelope(body, body.rowGroupBy ?? 'VEHICLE'), rows, totalCount: rows.length };
}
