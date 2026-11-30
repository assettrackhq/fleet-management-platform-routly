import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { clockCases, pinClock, unpinClock } from './clockMatrix';

/** One driver is never on two vehicles at once, whenever the demo is opened. */

interface Driven {
  id: string;
  driverId: string | null;
  begin: string;
  end: string | null;
}

/** Pairs of one driver's spans that overlap, as `driver: first / second`. */
function clashes(spans: Driven[]) {
  const byDriver = new Map<string, Driven[]>();
  for (const span of spans) {
    if (span.driverId) byDriver.set(span.driverId, [...(byDriver.get(span.driverId) ?? []), span]);
  }
  const found: string[] = [];
  for (const [driverId, own] of byDriver) {
    const sorted = [...own].sort((a, b) => a.begin.localeCompare(b.begin));
    for (let i = 1; i < sorted.length; i++) {
      const previousEnd = sorted[i - 1].end;
      if (previousEnd === null || sorted[i].begin < previousEnd) {
        found.push(`${driverId}: ${sorted[i - 1].id} / ${sorted[i].id}`);
      }
    }
  }
  return found;
}

afterAll(unpinClock);

describe.each(clockCases)('drivers at $at in $zone', (clock) => {
  let timeline: typeof import('../timeline');

  beforeAll(async () => {
    pinClock(clock);
    timeline = await import('../timeline');
  });

  it('never puts one driver on two vehicles at once in the logbook', () => {
    const trips = timeline.logbook.map((trip) => ({
      id: trip.id,
      driverId: trip.driverId ?? null,
      begin: trip.startTime,
      end: trip.endTime,
    }));
    expect(trips.length).toBeGreaterThan(0);
    expect(clashes(trips)).toEqual([]);
  });

  it('never does on the timeline either, open trips included', () => {
    const trips = timeline.activities.filter((activity) => activity.type === 'trip');
    expect(clashes(trips)).toEqual([]);
  });
});
