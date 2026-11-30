import { describe, expect, it } from 'vitest';
import { standingOf } from '../due.js';
import { KM, NOW, plan, readings } from './due.fixtures.js';

describe('distance', () => {
  it('counts from the last service, not from the odometer', () => {
    // Serviced at 90,000 km on a 10,000 km interval: due at 100,000, whatever
    // the truck had on it when the plan was written.
    const standing = standingOf(
      plan({ intervalMeters: 10_000 * KM, lastServiceMeters: 90_000 * KM }),
      readings({ odometerMeters: 95_000 * KM })
    );
    expect(standing.leading?.dueAt).toBe(100_000 * KM);
    expect(standing.leading?.remaining).toBe(5_000 * KM);
    expect(standing.status).toBe('OK');
  });

  it('warns inside a tenth of the interval when no lead was given', () => {
    const standing = standingOf(
      plan({ intervalMeters: 10_000 * KM }),
      readings({ odometerMeters: 9_500 * KM })
    );
    expect(standing.status).toBe('DUE_SOON');
  });

  it('honours the lead it was given instead', () => {
    const standing = standingOf(
      plan({ intervalMeters: 10_000 * KM, leadMeters: 100 * KM }),
      readings({ odometerMeters: 9_500 * KM })
    );
    expect(standing.status).toBe('OK');
  });

  it('is overdue once the reading passes it, and says by how much', () => {
    const standing = standingOf(
      plan({ intervalMeters: 10_000 * KM }),
      readings({ odometerMeters: 10_400 * KM })
    );
    expect(standing.status).toBe('OVERDUE');
    expect(standing.leading?.remaining).toBe(-400 * KM);
  });
});

describe('the calendar', () => {
  it('starts a never-serviced plan at creation rather than at the epoch', () => {
    // Otherwise every plan created today is overdue by fifty-six years — and
    // otherwise every calendar plan without history would start "now" on each
    // reading instead of when it was written.
    const standing = standingOf(plan({ intervalDays: 365 }), readings());
    expect(standing.status).toBe('OK');
    expect(standing.leading?.dueAt).toBe(
      new Date('2026-01-01T00:00:00Z').getTime() + 365 * 86_400_000
    );
  });

  it('measures from the last service once there is one', () => {
    const standing = standingOf(
      plan({ intervalDays: 30, lastServiceAt: new Date('2026-05-05T12:00:00Z') }),
      readings()
    );
    expect(standing.status).toBe('DUE_SOON');
    expect(standing.leading?.basis).toBe('TIME');
  });
});

describe('several clocks at once', () => {
  it('is decided by whichever arrives first', () => {
    // 15,000 km or a year, and the truck is the one that got there.
    const standing = standingOf(
      plan({ intervalMeters: 15_000 * KM, intervalDays: 365 }),
      readings({ odometerMeters: 15_100 * KM })
    );
    expect(standing.status).toBe('OVERDUE');
    expect(standing.leading?.basis).toBe('DISTANCE');
    expect(standing.legs).toHaveLength(2);
  });

  it('ranks two warnings by how much of the interval each has left', () => {
    // Both due soon: 200 km of 10,000 is a tighter call than 25 days of 365.
    const standing = standingOf(
      plan({ intervalMeters: 10_000 * KM, intervalDays: 365, leadDays: 30 }),
      readings({ odometerMeters: 9_800 * KM, now: NOW })
    );
    expect(standing.legs.map((leg) => leg.status)).toEqual(['DUE_SOON', 'OK']);
    expect(standing.leading?.basis).toBe('DISTANCE');
  });

  it('engine hours can lead as well', () => {
    const standing = standingOf(
      plan({ intervalMeters: 10_000 * KM, intervalSeconds: 250 * 3600 }),
      readings({ odometerMeters: 1_000 * KM, engineSeconds: 260 * 3600 })
    );
    expect(standing.status).toBe('OVERDUE');
    expect(standing.leading?.basis).toBe('ENGINE_HOURS');
  });
});
