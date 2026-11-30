import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * A window's days follow the local calendar, not 24-hour steps: across a
 * daylight-saving change every day still starts at local midnight, and a trip
 * counts on the day it began by the local clock.
 *
 * The plan is built at import from the wall clock and the zone, so each case
 * pins both explicitly and imports the dataset afresh.
 */

const HOUR = 3_600_000;

const cases = [
  // Clocks go back on 25 October 2026: that day has 25 hours.
  { change: 'October', now: [2026, 10, 1], first: [2026, 9, 19], changeDay: 25, hours: 25 },
  // Clocks go forward on 29 March 2026: that day has 23 hours.
  { change: 'March', now: [2026, 3, 5], first: [2026, 2, 23], changeDay: 29, hours: 23 },
] as const;

const localDate = (time: number | string) => {
  const date = new Date(time);
  return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
};

afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe.each(cases)('days across the $change change in Europe/Stockholm', (c) => {
  let periodTrips: typeof import('../periodTrips');
  let dayPlan: typeof import('../dayPlan');
  let from: string;
  let to: string;

  beforeAll(async () => {
    vi.stubEnv('TZ', 'Europe/Stockholm');
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(c.now[0], c.now[1], c.now[2], 12, 0));
    vi.resetModules();
    [periodTrips, dayPlan] = await Promise.all([import('../periodTrips'), import('../dayPlan')]);
    // The window a viewer picks: from local midnight of the first day to the end of today.
    from = new Date(c.first[0], c.first[1], c.first[2]).toISOString();
    to = new Date(c.now[0], c.now[1], c.now[2], 23, 59, 59, 999).toISOString();
  });

  it('starts every day at local midnight, one calendar day apart', () => {
    const days = periodTrips.dayBuckets(from, to);
    expect(days).toHaveLength(14);
    days.forEach((day, index) => {
      const start = new Date(day.start);
      expect([start.getHours(), start.getMinutes(), start.getSeconds()]).toEqual([0, 0, 0]);
      expect(day.from).toBe(start.toISOString());
      const expected = new Date(c.first[0], c.first[1], c.first[2] + index);
      expect(localDate(day.start)).toBe(localDate(expected.getTime()));
      if (index > 0) expect(Date.parse(days[index - 1].to)).toBe(day.start - 1);
    });
    expect(days.at(-1)?.to).toBe(to);
  });

  it(`makes the change day ${c.hours} hours long`, () => {
    const day = periodTrips
      .dayBuckets(from, to)
      .find((bucket) => new Date(bucket.start).getDate() === c.changeDay);
    expect(day).toBeDefined();
    if (!day) return;
    expect(Date.parse(day.to) + 1 - day.start).toBe(c.hours * HOUR);
  });

  it('puts each trip in the day of its local start date', () => {
    const days = periodTrips.dayBuckets(from, to);
    const trips = periodTrips.tripsIn(from, to);
    expect(trips.length).toBeGreaterThan(0);
    for (const day of days) {
      for (const trip of periodTrips.tripsIn(day.from, day.to)) {
        expect(localDate(trip.startTime)).toBe(localDate(day.start));
      }
    }
    const counted = days.reduce(
      (sum, day) => sum + periodTrips.tripsIn(day.from, day.to).length,
      0
    );
    expect(counted).toBe(trips.length);
  });

  it('plans the change day from midnight to the next midnight', () => {
    const planned = dayPlan
      .planDays()
      .filter((d) => new Date(d.dayStart).getDate() === c.changeDay);
    const dayEnd = (day: (typeof planned)[number]) =>
      day.spans.filter((span) => span.type !== 'speeding').at(-1)?.end;
    // Offline vehicles stop at their last report; the rest run to the next midnight.
    const full = planned.filter((day) => dayEnd(day) === day.dayStart + c.hours * HOUR);
    expect(full.length).toBeGreaterThan(0);
    for (const day of planned) {
      expect(new Date(day.dayStart).getHours()).toBe(0);
      expect(dayEnd(day) ?? day.dayStart).toBeLessThanOrEqual(day.dayStart + c.hours * HOUR);
    }
  });
});
