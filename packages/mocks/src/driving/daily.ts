import { calendarDay } from '../operations/fuelDays';
import { dayBuckets, totalsOf } from '../periodTrips';
import {
  costOf,
  getBase,
  inScope,
  type Scope,
  scoreOf,
  tripsOfBase,
  violationInRange,
} from './fixtures';

export function drivingDaily(from: string, to: string, scope: Scope = {}) {
  const inRange = getBase().filter((b) => inScope(b, scope));
  // A day's mileage is its trips: none before the plan's first day, so those
  // days score null, as days without driving do.
  return dayBuckets(from, to).map((day) => {
    // The viewer's calendar day: `from` is local midnight, in UTC often the day before.
    const date = calendarDay(day.start);
    const { distanceKm } = totalsOf(inRange.flatMap((b) => tripsOfBase(b, day.from, day.to)));
    const costs: Record<string, number> = {};
    for (const b of inRange)
      for (const v of b.violations) {
        if (!violationInRange(v, from, to, scope) || v.begin < day.from || v.begin > day.to) {
          continue;
        }
        costs[v.criterion] = (costs[v.criterion] ?? 0) + costOf(v);
      }
    const totalCost = Object.values(costs).reduce((a, b) => a + b, 0);
    const score = scoreOf(distanceKm, totalCost);
    const lost: Record<string, number> = {};
    if (score !== null && distanceKm > 0) {
      for (const [slug, cost] of Object.entries(costs)) lost[slug] = (100 * cost) / distanceKm;
      const lostTotal = Object.values(lost).reduce((a, b) => a + b, 0);
      if (lostTotal > 100)
        for (const slug of Object.keys(lost)) lost[slug] = (lost[slug] * 100) / lostTotal;
    }
    return { date, distanceKm, score, lost };
  });
}
