import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

/**
 * The vehicle page draws a 24-hour strip from these intervals, so each vehicle
 * needs a day that reads as a working day, and today's tail has to agree with
 * the live board beside it.
 *
 * The plan is built at import from the wall clock and the local zone, so each
 * case pins both and imports the dataset afresh: just after midnight some last
 * reports are still yesterday's, which is where the day boundary used to break.
 */

const DAY_MS = 86_400_000;

const cases = [
  { zone: 'UTC', hour: 23, minute: 59 },
  { zone: 'UTC', hour: 0, minute: 30 },
  { zone: 'UTC', hour: 12, minute: 0 },
  { zone: 'Europe/Warsaw', hour: 23, minute: 59 },
  // Some live vehicles last reported a few minutes before midnight.
  { zone: 'Europe/Warsaw', hour: 0, minute: 3 },
  { zone: 'Europe/Warsaw', hour: 0, minute: 30 },
  { zone: 'Europe/Warsaw', hour: 12, minute: 0 },
];

afterAll(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

interface Span {
  type: string;
  begin: number;
  end: number | null;
}

const timelineOf = (spans: Span[]) => spans.filter((span) => span.type !== 'speeding');

describe.each(cases)('the planned week at $hour:$minute in $zone', ({ zone, hour, minute }) => {
  let plan: typeof import('../dayPlan');
  let activity: typeof import('../activity');
  let data: typeof import('../data');

  beforeAll(async () => {
    vi.stubEnv('TZ', zone);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 15, hour, minute));
    vi.resetModules();
    [plan, activity, data] = await Promise.all([
      import('../dayPlan'),
      import('../activity'),
      import('../data'),
    ]);
  });

  it('runs in the zone it names', () => {
    expect(new Date().getTimezoneOffset()).toBe(zone === 'UTC' ? 0 : -120);
  });

  // A span that began under a minute before the cut used to be shortened to a
  // minute anyway, so the logbook listed a closed trip ending after "now" and
  // its replay, clipped at now, stopped short of it. Seconds matter, so this
  // sweeps the last three hours in 10-second steps rather than one instant.
  it('never closes a span after the moment the plan is cut at', () => {
    const pinned = Date.now();
    const late: string[] = [];
    for (let now = pinned - 3 * 3_600_000; now <= pinned; now += 10_000) {
      for (const day of plan.planDays(now)) {
        for (const span of day.spans) {
          if (span.end !== null && span.end > now) {
            late.push(`${day.vehicleId} ${span.type} ends ${span.end - now} ms after ${now}`);
          }
        }
      }
    }
    expect(late.slice(0, 5)).toEqual([]);
  });

  it('gives every vehicle four to eight trips on a full day', () => {
    // A full day runs to midnight; one cut at the last report or at now does not.
    const full = plan
      .planDays()
      .filter((day) => timelineOf(day.spans).at(-1)?.end === day.dayStart + DAY_MS);
    expect(full.length).toBeGreaterThan(0);
    for (const day of full) {
      const tripCount = day.spans.filter((span) => span.type === 'trip').length;
      expect(tripCount).toBeGreaterThanOrEqual(4);
      expect(tripCount).toBeLessThanOrEqual(8);
    }
  });

  it('starts each reported day parked at midnight and never overlaps itself', () => {
    for (const day of plan.planDays()) {
      const timeline = timelineOf(day.spans);
      if (timeline.length === 0) continue;
      expect(timeline[0]).toMatchObject({ type: 'parking', begin: day.dayStart });
      for (let i = 1; i < timeline.length; i++) {
        expect(timeline[i].begin).toBeGreaterThanOrEqual(timeline[i - 1].end ?? Infinity);
      }
    }
  });

  it('draws today for a live vehicle and nothing after an offline one last reported', () => {
    const week = plan.planDays();
    const now = Date.now();
    for (const vehicle of data.vehicles) {
      const days = week.filter((day) => day.vehicleId === vehicle.id);
      if (data.statusOf(vehicle.lastPosition) !== 'offline') {
        const today = days.find((day) => day.dayStart <= now && now < day.dayStart + DAY_MS);
        expect(today?.spans.length).toBeGreaterThan(0);
      } else if (vehicle.lastPosition) {
        const lastSeen = Date.parse(vehicle.lastPosition.timestamp);
        for (const span of days.flatMap((day) => day.spans)) {
          expect(span.end ?? Infinity).toBeLessThanOrEqual(lastSeen);
        }
      }
    }
  });

  // A trailer is towed at the truck's speed, so it can speed; it cannot idle.
  it('never has a towed asset idling', () => {
    const towed = new Set(
      data.vehicles.filter((v) => v.assetClass === 'UNPOWERED').map((v) => v.id)
    );
    const engineSpans = activity.activities.filter(
      (row) => towed.has(row.vehicleId) && row.type === 'idle'
    );
    expect(engineSpans).toHaveLength(0);
  });

  it('leaves open exactly what the live board says the vehicle is doing', () => {
    const wanted = { moving: 'trip', idle: 'idle', stopped: 'parking' } as const;
    for (const vehicle of data.vehicles) {
      const open = activity.activities.filter(
        (row) => row.vehicleId === vehicle.id && row.end === null
      );
      const status = data.statusOf(vehicle.lastPosition);
      if (status === 'offline') {
        expect(open).toHaveLength(0);
      } else {
        expect(open.map((row) => row.type)).toEqual([wanted[status]]);
      }
    }
  });

  it('writes every closed trip interval into the logbook', () => {
    const closedTrips = activity.activities.filter(
      (row) => row.type === 'trip' && row.end !== null
    );
    expect(activity.logbook).toHaveLength(closedTrips.length);
  });
});
