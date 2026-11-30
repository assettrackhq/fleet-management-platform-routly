import { totalsOf } from '../periodTrips';
import {
  breakdown,
  costOf,
  DRIVING_CRITERIA,
  type DrivingViolation,
  getBase,
  inScope,
  levelOf,
  type Scope,
  scoreOf,
  tripsOfBase,
  UNASSIGNED,
  violationInRange,
} from './fixtures';

export { drivingDaily } from './daily';

/** The summary and daily rollups, scored with the backend's arithmetic. */

function rowOf(
  id: string,
  name: string | null,
  extra: Record<string, unknown>,
  trips: number,
  distanceKm: number,
  durationSec: number,
  violations: DrivingViolation[]
) {
  const cost = violations.reduce((sum, v) => sum + costOf(v), 0);
  const score = scoreOf(distanceKm, cost);
  return {
    id,
    name,
    extra,
    trips,
    distanceKm,
    durationSec,
    violations: violations.length,
    score,
    level: levelOf(score),
    criteria: breakdown(violations),
    cost,
    rate: distanceKm > 0 ? (100 * violations.length) / distanceKm : 0,
    per100: {
      trips: distanceKm > 0 ? (100 * trips) / distanceKm : 0,
      cost: distanceKm > 0 ? (100 * cost) / distanceKm : 0,
      violations: distanceKm > 0 ? (100 * violations.length) / distanceKm : 0,
    },
  };
}

/**
 * The criteria list, as the API builds it: the requested criteria (all of
 * them by default) in profile order, `colorIndex` by position in that list —
 * so a filtered summary renumbers its hues, exactly like the real route.
 */
export function drivingCriteriaMeta(costs: Record<string, number>, requested: string[] = []) {
  const total = Object.values(costs).reduce((a, b) => a + b, 0);
  const listed =
    requested.length > 0
      ? DRIVING_CRITERIA.filter((c) => requested.includes(c.slug))
      : [...DRIVING_CRITERIA];
  return listed.map(({ slug, name }, colorIndex) => ({
    slug,
    name,
    criterion: slug,
    colorIndex,
    share: total > 0 ? (costs[slug] ?? 0) / total : 0,
  }));
}

export function drivingSummary(
  by: 'driver' | 'vehicle' | 'fleet',
  from: string,
  to: string,
  scope: Scope = {}
) {
  const inRange = getBase()
    .filter((b) => inScope(b, scope))
    .map((b) => {
      const trips = tripsOfBase(b, from, to);
      return {
        ...b,
        ...totalsOf(trips),
        tripList: trips,
        violations: b.violations.filter((v) => violationInRange(v, from, to, scope)),
      };
    });

  const groups = new Map<
    string,
    {
      name: string | null;
      extra: Record<string, unknown>;
      trips: number;
      distanceKm: number;
      durationSec: number;
      violations: DrivingViolation[];
    }
  >();
  for (const b of inRange) {
    const key =
      by === 'fleet' ? 'fleet' : by === 'driver' ? (b.driverId ?? UNASSIGNED) : b.vehicleId;
    const g = groups.get(key) ?? {
      name: by === 'fleet' ? null : by === 'driver' ? (b.driverId ? b.driverName : null) : b.name,
      extra: by === 'vehicle' ? { plateNumber: b.plateNumber } : {},
      trips: 0,
      distanceKm: 0,
      durationSec: 0,
      violations: [],
    };
    g.trips += b.trips;
    g.distanceKm += b.distanceKm;
    g.durationSec += b.durationSec;
    g.violations.push(...b.violations);
    groups.set(key, g);
  }

  const rows = [...groups.entries()]
    .map(([id, g]) =>
      rowOf(id, g.name, g.extra, g.trips, g.distanceKm, g.durationSec, g.violations)
    )
    .sort((a, b) => {
      if (a.score === null && b.score === null) return b.violations - a.violations;
      if (a.score === null) return 1;
      if (b.score === null) return -1;
      return a.score - b.score || b.violations - a.violations;
    });

  const scored = rows.filter((r) => r.score !== null);
  const violators = scored.filter((r) => r.violations > 0);
  const mean = (ns: number[]) => (ns.length > 0 ? ns.reduce((a, n) => a + n, 0) / ns.length : null);
  const totalDistance = rows.reduce((sum, r) => sum + r.distanceKm, 0);
  const totalCost = rows.reduce((sum, r) => sum + r.cost, 0);
  const totalViolations = rows.reduce((sum, r) => sum + r.violations, 0);

  const mid = (new Date(from).getTime() + new Date(to).getTime()) / 2;
  const halves = [
    { d: 0, c: 0 },
    { d: 0, c: 0 },
  ];
  for (const b of inRange) {
    for (const v of b.violations) halves[new Date(v.begin).getTime() < mid ? 0 : 1].c += costOf(v);
    for (const t of b.tripList) halves[Date.parse(t.startTime) < mid ? 0 : 1].d += t.distance;
  }
  const first = scoreOf(halves[0].d, halves[0].c);
  const second = scoreOf(halves[1].d, halves[1].c);

  const costs: Record<string, number> = {};
  for (const b of inRange)
    for (const v of b.violations) costs[v.criterion] = (costs[v.criterion] ?? 0) + costOf(v);

  return {
    rows,
    fleet: {
      trips: rows.reduce((sum, r) => sum + r.trips, 0),
      distanceKm: totalDistance,
      durationSec: rows.reduce((sum, r) => sum + r.durationSec, 0),
      avgScore: mean(scored.map((r) => r.score as number)),
      avgScoreViolators: mean(violators.map((r) => r.score as number)),
      violations: totalViolations,
      violationsPer100km: totalDistance > 0 ? (100 * totalViolations) / totalDistance : 0,
      costPer100km: totalDistance > 0 ? (100 * totalCost) / totalDistance : 0,
    },
    trend: {
      first,
      second,
      changePct: first === null || second === null || first === 0 ? null : (second - first) / first,
    },
    criteria: drivingCriteriaMeta(costs, scope.criteria),
  };
}
