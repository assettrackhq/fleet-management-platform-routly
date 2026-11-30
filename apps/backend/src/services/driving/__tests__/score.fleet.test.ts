import { describe, expect, it } from 'vitest';
import {
  bucketDaily,
  computeScore,
  dayKeyInTimezone,
  levelFor,
  meetsGate,
  scoreFleet,
  scoreTrend,
} from '../score.js';
import { OPTS } from './score.fixtures.js';

describe('scoreFleet', () => {
  it('averages scored objects and normalises by total distance', () => {
    const got = scoreFleet([
      { score: 40, violations: 2, cost: 60.2, distanceKm: 100 },
      { score: 100, violations: 0, cost: 0, distanceKm: 50 },
      { score: null, violations: 0, cost: 0, distanceKm: 5 },
    ]);
    expect(got.avgScore).toBe(70);
    expect(got.avgScoreViolators).toBe(40);
    expect(got.violations).toBe(2);
    expect(got.violationsPer100km).toBeCloseTo((100 * 2) / 155, 10);
    expect(got.costPer100km).toBeCloseTo((100 * 60.2) / 155, 10);
  });

  it('returns null averages and zero rates for an empty fleet', () => {
    expect(scoreFleet([])).toMatchObject({
      avgScore: null,
      avgScoreViolators: null,
      violations: 0,
    });
  });
});

describe('scoreTrend', () => {
  it('scores halves from summed D and cost', () => {
    // first: 100×20/50 = 40; second: 100×40/50 = 80; change +100%.
    const got = scoreTrend(
      { distanceKm: 50, durationSec: 1800, cost: 30 },
      { distanceKm: 50, durationSec: 1800, cost: 10 },
      OPTS
    );
    expect(got).toEqual({ first: 40, second: 80, changePct: 1 });
  });

  it('returns nulls when a half has too little driving', () => {
    const got = scoreTrend(
      { distanceKm: 5, durationSec: 1800, cost: 0 },
      { distanceKm: 50, durationSec: 1800, cost: 10 },
      OPTS
    );
    expect(got).toEqual({ first: null, second: 80, changePct: null });
  });
});

describe('bucketDaily', () => {
  it('scales lost points to 100 when they exceed the day', () => {
    // lost a=80, b=40 → total 120 → a=66.67, b=33.33; score=100×(100−120)/100 → 0.
    const [day] = bucketDaily(
      [
        {
          date: '2026-03-01',
          distanceKm: 100,
          durationSec: 3600,
          costsByCriterion: { a: 80, b: 40 },
        },
      ],
      OPTS
    );
    expect(day.score).toBe(0);
    expect(day.lost.a).toBeCloseTo(200 / 3, 10);
    expect(day.lost.b).toBeCloseTo(100 / 3, 10);
  });

  it('leaves lost empty for a scoreless day', () => {
    const [day] = bucketDaily(
      [{ date: '2026-03-02', distanceKm: 2, durationSec: 60, costsByCriterion: { a: 5 } }],
      OPTS
    );
    expect(day.score).toBeNull();
    expect(day.lost).toEqual({});
  });
});

describe('helpers', () => {
  it('computes a score of 100 for clean driving and null for no basis', () => {
    expect(computeScore(100, 0)).toBe(100);
    expect(computeScore(0, 0)).toBeNull();
    expect(computeScore(100, 250)).toBe(0);
  });

  it('maps bands to levels', () => {
    expect(levelFor(95, OPTS.bands)).toBe('excellent');
    expect(levelFor(80, OPTS.bands)).toBe('good');
    expect(levelFor(60, OPTS.bands)).toBe('average');
    expect(levelFor(59, OPTS.bands)).toBe('poor');
    expect(levelFor(null, OPTS.bands)).toBeNull();
  });

  it('applies the gate inclusively', () => {
    expect(meetsGate(10, 10)).toBe(true);
    expect(meetsGate(9.99, 10)).toBe(false);
  });

  it('buckets days in the organisation timezone', () => {
    // 22:00 UTC is already the next day in Moscow.
    expect(dayKeyInTimezone(new Date('2026-01-01T22:00:00Z'), 'Europe/Moscow')).toBe('2026-01-02');
    expect(dayKeyInTimezone(new Date('2026-01-01T22:00:00Z'), 'UTC')).toBe('2026-01-01');
  });
});
