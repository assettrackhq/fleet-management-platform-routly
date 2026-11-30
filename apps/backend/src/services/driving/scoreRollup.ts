import { computeScore, meetsGate, type ScoreOptions } from './scoreCore.js';

export interface FleetScore {
  avgScore: number | null;
  avgScoreViolators: number | null;
  violations: number;
  violationsPer100km: number;
  costPer100km: number;
}

/** Fleet rollup over already-scored objects. */
export function scoreFleet(
  objects: Array<{ score: number | null; violations: number; cost: number; distanceKm: number }>
): FleetScore {
  const scored = objects.filter((o) => o.score !== null);
  const violators = objects.filter((o) => o.score !== null && o.violations > 0);
  const totalDistance = objects.reduce((sum, o) => sum + o.distanceKm, 0);
  const totalCost = objects.reduce((sum, o) => sum + o.cost, 0);
  const totalViolations = objects.reduce((sum, o) => sum + o.violations, 0);
  const mean = (scores: number[]): number | null =>
    scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null;

  return {
    avgScore: mean(scored.map((o) => o.score as number)),
    avgScoreViolators: mean(violators.map((o) => o.score as number)),
    violations: totalViolations,
    violationsPer100km: totalDistance > 0 ? (100 * totalViolations) / totalDistance : 0,
    costPer100km: totalDistance > 0 ? (100 * totalCost) / totalDistance : 0,
  };
}

export interface TrendHalves {
  first: number | null;
  second: number | null;
  changePct: number | null;
}

/** Trend from two halves' summed basis and cost — never from averaged scores. */
export function scoreTrend(
  first: { distanceKm: number; durationSec: number; cost: number },
  second: { distanceKm: number; durationSec: number; cost: number },
  opts: Pick<ScoreOptions, 'minDistanceKm' | 'metric'>
): TrendHalves {
  const scoreHalf = (half: typeof first) =>
    meetsGate(half.distanceKm, opts.minDistanceKm)
      ? computeScore(opts.metric === 'duration' ? half.durationSec : half.distanceKm, half.cost)
      : null;
  const firstScore = scoreHalf(first);
  const secondScore = scoreHalf(second);
  const changePct =
    firstScore === null || secondScore === null || firstScore === 0
      ? null
      : (secondScore - firstScore) / firstScore;
  return { first: firstScore, second: secondScore, changePct };
}

export interface DayScore {
  date: string;
  distanceKm: number;
  score: number | null;
  /** Lost points per criterion, scaled to sum 100 when they exceed it. */
  lost: Record<string, number>;
}

/**
 * Per-day scores in the organisation's timezone.
 *
 * `lost_c = 100 × cost_c / D_day`, rescaled when the parts exceed the whole:
 * a day cannot lose more than a hundred points, and an unscaled chart would
 * pretend it did.
 */
export function bucketDaily(
  days: Array<{
    date: string;
    distanceKm: number;
    durationSec: number;
    costsByCriterion: Record<string, number>;
  }>,
  opts: Pick<ScoreOptions, 'minDistanceKm' | 'metric'>
): DayScore[] {
  return days.map((day) => {
    const totalCost = Object.values(day.costsByCriterion).reduce((a, b) => a + b, 0);
    const basis = opts.metric === 'duration' ? day.durationSec : day.distanceKm;
    const score = meetsGate(day.distanceKm, opts.minDistanceKm)
      ? computeScore(basis, totalCost)
      : null;
    const lost: Record<string, number> = {};
    if (score !== null && basis > 0) {
      for (const [slug, cost] of Object.entries(day.costsByCriterion)) {
        lost[slug] = (100 * cost) / basis;
      }
      const lostTotal = Object.values(lost).reduce((a, b) => a + b, 0);
      if (lostTotal > 100) {
        for (const slug of Object.keys(lost)) lost[slug] = (lost[slug] * 100) / lostTotal;
      }
    }
    return { date: day.date, distanceKm: day.distanceKm, score, lost };
  });
}

/**
 * One formatter per time zone. Building an `Intl.DateTimeFormat` costs far more
 * than using one, and a month's summary asks for a day key per violation and
 * per trip — thousands of times, in the same one or two zones.
 */
const DAY_FORMATS = new Map<string, Intl.DateTimeFormat>();

function dayFormat(timeZone: string): Intl.DateTimeFormat {
  let format = DAY_FORMATS.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    DAY_FORMATS.set(timeZone, format);
  }
  return format;
}

/** Calendar day key (`YYYY-MM-DD`) in a timezone, from a timestamp. */
export function dayKeyInTimezone(timestamp: Date, timeZone: string): string {
  const parts = dayFormat(timeZone).formatToParts(timestamp);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}
