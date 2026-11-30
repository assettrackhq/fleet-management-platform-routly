import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clockCases, pinClock, unpinClock } from './clockMatrix';

/**
 * A violation is its trip's driver's, whenever the demo is opened.
 *
 * A trip's driver is settled at the trip's start. When a rota shift on the
 * unit began between that start and a speeding minute inside the trip, the
 * minute was credited to the shift's driver, so a driver's violations and
 * their trips' scores disagreed.
 */

const FROM = '2026-09-01T00:00:00.000Z';
const TO = '2026-11-30T00:00:00.000Z';
const UNASSIGNED = 'unassigned';

afterAll(unpinClock);

describe.each(clockCases)('violation drivers at $at in $zone', (clock) => {
  let timeline: typeof import('../timeline');
  let driving: typeof import('../driving');

  beforeAll(async () => {
    pinClock(clock);
    timeline = await import('../timeline');
    driving = await import('../driving');
  });

  const tripDrivers = () =>
    new Map(timeline.logbook.map((trip) => [trip.id, trip.driverId ?? null]));

  it("names its trip's driver on every violation in the feed", () => {
    const drivers = tripDrivers();
    const feed = driving.drivingViolations(FROM, TO);
    expect(feed.length).toBeGreaterThan(0);
    const wrong = feed
      .filter((v) => (v.driver?.id ?? null) !== drivers.get(v.tripId))
      .map((v) => `${v.id}: ${v.driver?.id ?? null} on ${drivers.get(v.tripId) ?? null}'s trip`);
    expect(wrong).toEqual([]);
  });

  it("names its trip's driver on every speeding interval of the timeline", () => {
    const trips = timeline.activities.filter((a) => a.type === 'trip');
    const wrong = timeline.activities
      .filter((a) => a.type === 'speeding')
      .flatMap((s) => {
        const trip = trips.find(
          (t) =>
            t.vehicleId === s.vehicleId && t.begin <= s.begin && (t.end === null || s.begin < t.end)
        );
        return trip?.driverId === s.driverId
          ? []
          : [`${s.id}: ${s.driverId} on ${trip ? (trip.driverId ?? 'nobody') : 'no trip'}'s trip`];
      });
    expect(wrong).toEqual([]);
  });

  it("counts in each driver's ranking row the violations of that driver's trips", () => {
    const drivers = tripDrivers();
    const expected = new Map<string, number>();
    for (const v of driving.drivingViolations(FROM, TO)) {
      const id = drivers.get(v.tripId) ?? UNASSIGNED;
      expected.set(id, (expected.get(id) ?? 0) + 1);
    }
    const ranked = new Map(
      driving
        .drivingSummary('driver', FROM, TO)
        .rows.filter((row) => row.violations > 0)
        .map((row) => [row.id, row.violations])
    );
    expect(ranked).toEqual(expected);
  });
});
