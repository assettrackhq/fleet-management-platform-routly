import { vi } from 'vitest';

/**
 * The fixed times of day the demo is opened at, for suites whose answer
 * depends on "now".
 *
 * The plan, the rota and the driver assignments are all laid out from "now",
 * so a clash shows up only at some times of day: the suite once went red at
 * 22:45 and green at 08:00 on the same tree. Each case pins the zone and the
 * clock, and the suite imports the dataset afresh after `pinClock`.
 *
 * The dates cover both kinds of yesterday for the first crew pair (whose
 * drivers swap units on every third day) in both zones — 19 October is a
 * plain day before it in each, 20 October follows a swap day in UTC and
 * 21 October one in Stockholm — and 25 October, the 25-hour day the clocks go
 * back on in Stockholm.
 */

const zones = ['Europe/Stockholm', 'UTC'] as const;
const dates = [19, 20, 21, 25] as const;
const times = [
  [0, 30],
  [8, 0],
  [22, 45],
] as const;

export interface ClockCase {
  zone: (typeof zones)[number];
  date: number;
  hour: number;
  minute: number;
  at: string;
}

export const clockCases: ClockCase[] = zones.flatMap((zone) =>
  dates.flatMap((date) =>
    times.map(([hour, minute]) => ({
      zone,
      date,
      hour,
      minute,
      at: `2026-10-${date} ${hour}:${String(minute).padStart(2, '0')}`,
    }))
  )
);

/** Pins the zone and the clock to a case and drops the cached dataset modules. */
export function pinClock({ zone, date, hour, minute }: ClockCase) {
  vi.stubEnv('TZ', zone);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, date, hour, minute));
  vi.resetModules();
}

/** Undoes `pinClock`, for an `afterAll`. */
export function unpinClock() {
  vi.useRealTimers();
  vi.unstubAllEnvs();
}
