import { describe, expect, it } from 'vitest';
import { type ScoreOptions, scoreObject, violationCost } from '../score.js';
import { OPTS } from './score.fixtures.js';

/**
 * Hand-computed reference. Driver: one 100 km / 3600 s trip, two violations —
 * speeding w=3 over 20 km (cost 60) and a harsh-acceleration point w=2
 * (cost 0.2). D=100, cost=60.2, score=round(100×39.8/100)=40 → poor.
 */
describe('scoreObject', () => {
  it('scores a driver from the spec example', () => {
    const got = scoreObject(
      [{ distanceKm: 100, durationSec: 3600 }],
      [
        { type: 'speeding', weight: 3, distanceKm: 20, durationSec: 600 },
        { type: 'harsh-acceleration', weight: 2, distanceKm: 0, durationSec: 3 },
      ],
      OPTS
    );
    expect(got).toMatchObject({
      trips: 1,
      distanceKm: 100,
      durationSec: 3600,
      cost: 60.2,
      score: 40,
      level: 'poor',
    });
  });

  it('returns null below the distance gate', () => {
    const got = scoreObject([{ distanceKm: 5, durationSec: 3600 }], [], OPTS);
    expect(got.score).toBeNull();
    expect(got.level).toBeNull();
  });
});

describe('violationCost', () => {
  it('charges a point violation weight × 0.1', () => {
    expect(
      violationCost(
        { type: 'harsh-braking', weight: 2, distanceKm: 0, durationSec: 3 },
        { metric: 'distance' }
      )
    ).toBe(0.2);
  });

  it('charges duration violations by seconds', () => {
    expect(
      violationCost(
        { type: 'speeding', weight: 0.1, distanceKm: 5, durationSec: 600 },
        { metric: 'duration' }
      )
    ).toBe(60);
  });

  it('charges a 30 s speeding weight × 30 — above the floor, the seconds count', () => {
    expect(
      violationCost(
        { type: 'speeding', weight: 3, distanceKm: 0.5, durationSec: 30 },
        { metric: 'duration' }
      )
    ).toBe(90);
  });

  it('charges a point violation weight × 6 s in duration mode, the 0.1 km mirror', () => {
    expect(
      violationCost(
        { type: 'harsh-braking', weight: 6, distanceKm: 0, durationSec: 0 },
        { metric: 'duration' }
      )
    ).toBe(36);
  });
});

describe('duration mode', () => {
  const durationOpts: ScoreOptions = { ...OPTS, metric: 'duration' };

  it('does not let point violations go free', () => {
    // Twenty HIGH harsh brakes (weight 6, 0 s each) cost 20 × 6 × 6 = 720 s of
    // a 3600 s hour: 100 × 2880 / 3600 = 80, not the perfect 100 a zero-second
    // cost used to leave.
    const brakes = Array.from({ length: 20 }, () => ({
      type: 'harsh-braking',
      weight: 6,
      distanceKm: 0,
      durationSec: 0,
    }));
    const got = scoreObject([{ distanceKm: 100, durationSec: 3600 }], brakes, durationOpts);
    expect(got.cost).toBe(720);
    expect(got.score).toBe(80);
  });

  it('scores against seconds but still gates on kilometres', () => {
    // cost 60 over 3600 s → 100×3540/3600 = 98.33 → 98, excellent.
    const got = scoreObject(
      [{ distanceKm: 100, durationSec: 3600 }],
      [{ type: 'speeding', weight: 0.1, distanceKm: 5, durationSec: 600 }],
      durationOpts
    );
    expect(got.score).toBe(98);
    expect(got.level).toBe('excellent');
  });

  it('yields no score without mileage even with hours of driving', () => {
    const got = scoreObject([{ distanceKm: 5, durationSec: 3600 }], [], durationOpts);
    expect(got.score).toBeNull();
  });
});
