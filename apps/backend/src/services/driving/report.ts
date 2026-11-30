/**
 * Driving Score report assembly (`apps/docs/docs/concepts/driving-score.md`).
 *
 * Grouping and shaping live here so the routes stay thin and the assembly is
 * unit-testable without a database: `fetch.ts` loads, `score.ts` computes,
 * this file groups. Nothing here touches Prisma.
 *
 * Conventions decided once and documented here:
 * - `by=fleet` returns one aggregate row (`id: 'fleet'`), same Row shape.
 * - `rate` is violations per 100 km (0 without mileage).
 * - rows sort by score ascending, nulls last; ties break by violations
 *   descending, then id ascending, so pagination over a feed is stable.
 * - halves split the effective period at its temporal midpoint.
 * - `criteria[]` follows the profile order (stable `colorIndex`), plus any
 *   extra slugs seen in the data, then `other` last when it has cost.
 */

import {
  type DrivingDataset,
  type FetchedTrip,
  type FetchedViolation,
  UNASSIGNED_DRIVER,
} from './fetch.js';
import type { SummaryBy, SummaryInput, SummaryResult, SummaryRow } from './reportTypes.js';
import { criterionCells, scoreFleet, scoreObject, scoreTrend, violationCost } from './score.js';

export type { SummaryBy, SummaryInput, SummaryResult } from './reportTypes.js';

/** Group key: driver id, vehicle id, or the single fleet bucket. */
function keyOf(by: SummaryBy, vehicleId: string, driverId: string | null): string {
  if (by === 'fleet') return 'fleet';
  // The unassigned row's id is also a driver filter value (`driverIds=unassigned`),
  // so a drill-down from this row asks for exactly the rows it summarises.
  if (by === 'driver') return driverId ?? UNASSIGNED_DRIVER;
  return vehicleId;
}

export function buildSummary(input: SummaryInput): SummaryResult {
  const { dataset, by, from, to, opts, criteriaOrder } = input;

  const tripsBy = new Map<string, FetchedTrip[]>();
  const violationsBy = new Map<string, FetchedViolation[]>();
  const pushTo = <T>(map: Map<string, T[]>, key: string, value: T) => {
    const list = map.get(key);
    if (list) list.push(value);
    else map.set(key, [value]);
  };
  for (const t of dataset.trips) pushTo(tripsBy, keyOf(by, t.vehicleId, t.driverId), t);
  for (const v of dataset.violations) pushTo(violationsBy, keyOf(by, v.vehicleId, v.driverId), v);

  const rows: SummaryRow[] = [];
  for (const key of new Set([...tripsBy.keys(), ...violationsBy.keys()])) {
    const trips = tripsBy.get(key) ?? [];
    const violations = violationsBy.get(key) ?? [];
    const scored = scoreObject(trips, violations, opts);

    const criteria = criterionCells(violations, opts);

    rows.push({
      id: key,
      name: nameOf(by, key, dataset),
      extra: extraOf(by, key, dataset),
      trips: scored.trips,
      distanceKm: scored.distanceKm,
      durationSec: scored.durationSec,
      violations: violations.length,
      score: scored.score,
      level: scored.level,
      criteria,
      cost: scored.cost,
      rate: scored.distanceKm > 0 ? (100 * violations.length) / scored.distanceKm : 0,
      per100: {
        trips: scored.distanceKm > 0 ? (100 * scored.trips) / scored.distanceKm : 0,
        cost: scored.distanceKm > 0 ? (100 * scored.cost) / scored.distanceKm : 0,
        violations: scored.distanceKm > 0 ? (100 * violations.length) / scored.distanceKm : 0,
      },
    });
  }

  rows.sort((a, b) => {
    if (a.score === null && b.score === null)
      return b.violations - a.violations || (a.id < b.id ? -1 : 1);
    if (a.score === null) return 1;
    if (b.score === null) return -1;
    return a.score - b.score || b.violations - a.violations || (a.id < b.id ? -1 : 1);
  });

  const fleetRollup = scoreFleet(
    rows.map((r) => ({
      score: r.score,
      violations: r.violations,
      cost: r.cost,
      distanceKm: r.distanceKm,
    }))
  );

  // Trend halves from summed basis and cost — never from averaged scores.
  const mid = from.getTime() + (to.getTime() - from.getTime()) / 2;
  const halve = (begin: Date) => (begin.getTime() < mid ? 0 : 1);
  const halves = [
    { distanceKm: 0, durationSec: 0, cost: 0 },
    { distanceKm: 0, durationSec: 0, cost: 0 },
  ];
  for (const t of dataset.trips) {
    const h = halves[halve(t.begin)];
    h.distanceKm += t.distanceKm;
    h.durationSec += t.durationSec;
  }
  for (const v of dataset.violations) {
    halves[halve(v.begin)].cost += violationCost(v, opts);
  }

  // Impact shares over violation cost; `other` (no scoring criterion) trails.
  const costsByCriterion: Record<string, number> = {};
  for (const v of dataset.violations) {
    costsByCriterion[v.type] = (costsByCriterion[v.type] ?? 0) + violationCost(v, opts);
  }
  // Cost shares over the violations' cost: profile order first (stable
  // colorIndex), then any extra slugs seen in the data by cost descending.
  // The frontend takes top-5 plus "other" from these shares.
  const totalCost = Object.values(costsByCriterion).reduce((a, b) => a + b, 0);
  const profileFirst = (slug: string) => {
    const i = criteriaOrder.indexOf(slug);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  const ordered = [...new Set([...criteriaOrder, ...Object.keys(costsByCriterion)])].sort(
    (a, b) => {
      const pa = profileFirst(a);
      const pb = profileFirst(b);
      if (pa !== pb) return pa - pb;
      return (costsByCriterion[b] ?? 0) - (costsByCriterion[a] ?? 0);
    }
  );
  const criteria = ordered.map((slug, colorIndex) => ({
    // Calculators are criteria 1:1, so slug and criterion coincide.
    slug,
    name: dataset.criterionNames.get(slug) ?? slug,
    criterion: slug,
    colorIndex,
    share: totalCost > 0 ? (costsByCriterion[slug] ?? 0) / totalCost : 0,
  }));

  return {
    rows,
    fleet: {
      trips: rows.reduce((sum, r) => sum + r.trips, 0),
      distanceKm: rows.reduce((sum, r) => sum + r.distanceKm, 0),
      durationSec: rows.reduce((sum, r) => sum + r.durationSec, 0),
      ...fleetRollup,
    },
    trend: scoreTrend(halves[0], halves[1], opts),
    criteria,
  };
}

function nameOf(by: SummaryBy, key: string, dataset: DrivingDataset): string | null {
  if (by === 'fleet') return null;
  if (by === 'driver') {
    if (key === UNASSIGNED_DRIVER) return null;
    return dataset.driverNames.get(key) ?? null;
  }
  return dataset.vehicleNames.get(key)?.name ?? null;
}

function extraOf(by: SummaryBy, key: string, dataset: DrivingDataset): Record<string, unknown> {
  if (by === 'vehicle') {
    const plateNumber = dataset.vehicleNames.get(key)?.plateNumber;
    return plateNumber ? { plateNumber } : {};
  }
  return {};
}

export { buildDaily } from './daily.js';
