/**
 * Driving Score (`apps/docs/docs/concepts/driving-score.md`, "Formula").
 *
 * Pure arithmetic over violations and trip mileage the fetch layer loads —
 * no Prisma, no clock, no config access. Everything a report, an API route
 * and a unit test needs is a pure function here; the database stays in
 * `fetch.ts`, and no score is ever computed in a browser.
 *
 * The formula, for one object (vehicle, driver, fleet half, day) over a set
 * of violations and trips:
 *
 *   D     = Σ trip distance (km), or Σ trip duration (s) in duration mode
 *   cost  = Σ weight × max(distanceKm, 0.1)   (distance mode)
 *           Σ weight × max(durationSec, 6)     (duration mode)
 *   score = D ≥ minDistanceKm ? round(clamp(100 × (D − cost) / D, 0, 100)) : null
 *
 * A point violation covers no distance and no time, so it still costs a
 * floor — `weight × 0.1` km, or `weight × 6` s — otherwise a harsh braking
 * would be free exactly when it is sharpest. The two floors are the same
 * stretch of road: 0.1 km takes 6 s at 60 km/h, so a point event weighs about
 * the same whichever metric the fleet scores in. The distance gate always reads kilometres, even in duration mode: "too little
 * driving for a score" is about mileage, not about the unit the cost is in.
 */

type DrivingMetric = 'distance' | 'duration';

export type ScoreLevel = 'excellent' | 'good' | 'average' | 'poor';

export interface ScoreBands {
  excellent: number;
  good: number;
  average: number;
}

export interface ScoreOptions {
  metric: DrivingMetric;
  bands: ScoreBands;
  minDistanceKm: number;
  /** Point violations cost weight × this when they cover no distance. */
  pointKm?: number;
  /** Duration mode's floor: weight × this when they cover no time. */
  pointSec?: number;
}

export interface ViolationInput {
  type: string;
  weight: number;
  distanceKm: number;
  durationSec: number;
}

export interface TripInput {
  distanceKm: number;
  durationSec: number;
}

/** The least a violation covers in distance mode, km. */
const MIN_VIOLATION_KM = 0.1;
/** The same floor in duration mode: 0.1 km at 60 km/h is 6 s. */
const MIN_VIOLATION_SEC = 6;

export function levelFor(score: number | null, bands: ScoreBands): ScoreLevel | null {
  if (score === null) return null;
  if (score >= bands.excellent) return 'excellent';
  if (score >= bands.good) return 'good';
  if (score >= bands.average) return 'average';
  return 'poor';
}

/** Cost of one violation in the active metric, never below the point floor. */
export function violationCost(
  v: ViolationInput,
  opts: Pick<ScoreOptions, 'metric' | 'pointKm' | 'pointSec'>
): number {
  if (opts.metric === 'duration') {
    return v.weight * Math.max(v.durationSec, opts.pointSec ?? MIN_VIOLATION_SEC);
  }
  return v.weight * Math.max(v.distanceKm, opts.pointKm ?? MIN_VIOLATION_KM);
}

export interface CriterionCell {
  count: number;
  /** Kilometres or seconds of violation, in the active metric. */
  amount: number;
  cost: number;
}

/**
 * Per-criterion count, amount and cost — the `count · magnitude (cost)`
 * cell the table, the report and the trip card all show. Only criteria that
 * occurred get a key.
 */
export function criterionCells(
  violations: ViolationInput[],
  opts: Pick<ScoreOptions, 'metric' | 'pointKm' | 'pointSec'>
): Record<string, CriterionCell> {
  const cells: Record<string, CriterionCell> = {};
  for (const v of violations) {
    const cell = cells[v.type] ?? { count: 0, amount: 0, cost: 0 };
    cell.count += 1;
    cell.amount += opts.metric === 'duration' ? v.durationSec : v.distanceKm;
    cell.cost += violationCost(v, opts);
    cells[v.type] = cell;
  }
  return cells;
}

/**
 * The score for summed basis and cost — the one formula the object, fleet-half
 * and day computations all share. Halves are scored from their summed basis
 * and cost, never averaged from per-object scores.
 *
 * `basis` is D in the active metric (kilometres, or seconds of driving);
 * `cost` is in the same unit. Null when there is nothing to score against.
 */
export function computeScore(basis: number, cost: number): number | null {
  if (!(basis > 0)) return null;
  return Math.round(Math.min(100, Math.max(0, (100 * (basis - cost)) / basis)));
}

/**
 * Whether an object drove enough to earn a score at all.
 *
 * Always kilometres, even in duration mode: "too little driving" is about
 * mileage. A vehicle that idled all week has duration but no distance, and
 * gets no score rather than a perfect one.
 */
export function meetsGate(distanceKm: number, minDistanceKm: number): boolean {
  return distanceKm >= minDistanceKm;
}

export interface ObjectScore {
  trips: number;
  distanceKm: number;
  durationSec: number;
  cost: number;
  score: number | null;
  level: ScoreLevel | null;
}

/** Aggregate trips + violations of one object (vehicle, driver) into its score. */
export function scoreObject(
  trips: TripInput[],
  violations: ViolationInput[],
  opts: ScoreOptions
): ObjectScore {
  const distanceKm = trips.reduce((sum, t) => sum + t.distanceKm, 0);
  const durationSec = trips.reduce((sum, t) => sum + t.durationSec, 0);
  const cost = violations.reduce((sum, v) => sum + violationCost(v, opts), 0);
  const basis = opts.metric === 'duration' ? durationSec : distanceKm;
  const score = meetsGate(distanceKm, opts.minDistanceKm) ? computeScore(basis, cost) : null;
  return {
    trips: trips.length,
    distanceKm,
    durationSec,
    cost,
    score,
    level: levelFor(score, opts.bands),
  };
}
