/**
 * Per-day bucketing for the Driving Score (`apps/docs/docs/concepts/driving-score.md`, "Fleet figures").
 *
 * Shared by the daily chart and the DATE-grouped Driving Score report, so a
 * day in the downloaded file is the same day, with the same trips and the same
 * violations, as the bar on the screen.
 */

import type { DrivingDataset, FetchedTrip, FetchedViolation } from './fetch.js';
import { bucketDaily, dayKeyInTimezone, type ScoreOptions, violationCost } from './score.js';

export interface DayRow {
  date: string;
  distanceKm: number;
  score: number | null;
  lost: Record<string, number>;
}

export interface DailyInput {
  dataset: Pick<DrivingDataset, 'trips' | 'violations'>;
  from: Date;
  to: Date;
  timeZone: string;
  opts: ScoreOptions;
}

export interface DayBucket {
  date: string;
  trips: FetchedTrip[];
  violations: FetchedViolation[];
}

/**
 * Every calendar day the period touches, in order, with the trips and
 * violations that began on it. Days are walked in 6-hour steps so each one
 * appears exactly once, regardless of DST transitions; a row beginning on a
 * day outside the period (it cannot, the fetch bounds it) is dropped.
 */
export function groupByDay(input: Omit<DailyInput, 'opts'>): DayBucket[] {
  const { dataset, from, to, timeZone } = input;

  const days = new Map<string, DayBucket>();
  const touch = (date: string) => {
    if (!days.has(date)) days.set(date, { date, trips: [], violations: [] });
  };
  for (let t = from.getTime(); t < to.getTime(); t += 6 * 3_600_000) {
    touch(dayKeyInTimezone(new Date(t), timeZone));
  }
  // The right edge belongs to its own day when the period ends on it.
  touch(dayKeyInTimezone(new Date(Math.max(to.getTime() - 1, from.getTime())), timeZone));

  for (const t of dataset.trips) days.get(dayKeyInTimezone(t.begin, timeZone))?.trips.push(t);
  for (const v of dataset.violations) {
    days.get(dayKeyInTimezone(v.begin, timeZone))?.violations.push(v);
  }
  return [...days.values()];
}

/** Per-day scores and lost points across the effective period. */
export function buildDaily(input: DailyInput): DayRow[] {
  const { opts } = input;
  return bucketDaily(
    groupByDay(input).map((day) => {
      const costsByCriterion: Record<string, number> = {};
      for (const v of day.violations) {
        costsByCriterion[v.type] = (costsByCriterion[v.type] ?? 0) + violationCost(v, opts);
      }
      return {
        date: day.date,
        distanceKm: day.trips.reduce((sum, t) => sum + t.distanceKm, 0),
        durationSec: day.trips.reduce((sum, t) => sum + t.durationSec, 0),
        costsByCriterion,
      };
    }),
    opts
  );
}
