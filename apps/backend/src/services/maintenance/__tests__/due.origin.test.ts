import { describe, expect, it } from 'vitest';
import { standingOf } from '../due.js';
import { KM, NOW, plan, readings } from './due.fixtures.js';

describe('a plan with nothing set', () => {
  it('can never come due', () => {
    // A plan is allowed to be a note on a vehicle. It should not be a warning.
    const standing = standingOf(plan(), readings({ odometerMeters: 10 ** 9 }));
    expect(standing).toEqual({ status: 'OK', legs: [], leading: null });
  });

  it('ignores an interval of zero rather than dividing by it', () => {
    const standing = standingOf(plan({ intervalMeters: 0, intervalDays: 0 }), readings());
    expect(standing.legs).toHaveLength(0);
  });
});

describe('stage 0: origin, readings and flags', () => {
  it('a 10,000 km plan snapshotted at 90,000 is OK with 10,000 left', () => {
    const standing = standingOf(
      plan({ intervalMeters: 10_000 * KM, lastServiceMeters: 90_000 * KM }),
      readings({ odometerMeters: 90_000 * KM })
    );
    expect(standing.leading?.dueAt).toBe(100_000 * KM);
    expect(standing.leading?.remaining).toBe(10_000 * KM);
    expect(standing.leading?.progress).toBe(0);
    expect(standing.status).toBe('OK');
  });

  it('a calendar plan without history starts at creation, not now', () => {
    const standing = standingOf(
      plan({
        intervalDays: 30,
        createdAt: new Date('2026-01-01T00:00:00Z'),
      }),
      readings({ now: new Date('2026-01-15T12:00:00Z') })
    );
    expect(standing.leading?.remaining).toBeGreaterThan(15 * 86_400_000);
    expect(standing.leading?.remaining).toBeLessThanOrEqual(16 * 86_400_000);
    expect(standing.status).toBe('OK');
  });

  it('a leg without a reading rides along but does not vote', () => {
    const standing = standingOf(plan({ intervalMeters: 10_000 * KM, intervalDays: 365 }), {
      odometerMeters: 0,
      engineSeconds: 0,
      now: NOW,
      hasOdometer: false,
      hasEngineSeconds: true,
    });
    const distance = standing.legs.find((leg) => leg.basis === 'DISTANCE');
    expect(distance?.hasReading).toBe(false);
    // The unread distance leg would be OVERDUE at zero; the plan answers OK.
    expect(standing.status).toBe('OK');
    expect(standing.leading?.basis).toBe('TIME');
  });

  it('flags a counter behind its origin instead of scoring 120%', () => {
    const standing = standingOf(
      plan({ intervalMeters: 10_000 * KM, lastServiceMeters: 90_000 * KM }),
      readings({ odometerMeters: 85_000 * KM })
    );
    expect(standing.leading?.readingBehindOrigin).toBe(true);
    expect(standing.leading?.progress).toBe(0);
    expect(standing.status).toBe('OK');
  });

  it('progress passes 1 when overdue', () => {
    const standing = standingOf(
      plan({ intervalMeters: 10_000 * KM, lastServiceMeters: 90_000 * KM }),
      readings({ odometerMeters: 105_000 * KM })
    );
    expect(standing.status).toBe('OVERDUE');
    expect(standing.leading?.progress).toBeCloseTo(1.5, 10);
  });

  it('a plan with no origin yet does not count from zero', () => {
    // Written before the vehicle ever reported; the first reading is 90,000
    // km. That is where the interval starts, not 80,000 past where it ended.
    const standing = standingOf(
      plan({ intervalMeters: 10_000 * KM, lastServiceMeters: null }),
      readings({ odometerMeters: 90_000 * KM, hasOdometer: true })
    );
    const distance = standing.legs[0];
    expect(distance.hasOrigin).toBe(false);
    expect(distance.remaining).toBe(10_000 * KM);
    expect(distance.progress).toBe(0);
    expect(standing.status).toBe('OK');
    expect(standing.leading).toBeNull();
  });

  it('a leg with no origin stays out of the vote', () => {
    const standing = standingOf(
      plan({
        intervalSeconds: 250 * 3600,
        lastServiceSeconds: null,
        intervalDays: 30,
        lastServiceAt: new Date('2026-05-05T12:00:00Z'),
      }),
      readings({ engineSeconds: 5_000 * 3600 })
    );
    expect(standing.status).toBe('DUE_SOON');
    expect(standing.leading?.basis).toBe('TIME');
  });
});
