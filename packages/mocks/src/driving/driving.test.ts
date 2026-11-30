import { describe, expect, it } from 'vitest';
import { logbook } from '../timeline.js';
import {
  DRIVING_CRITERIA,
  decodeDrivingCursor,
  drivingCriteriaMeta,
  drivingDaily,
  drivingMap,
  drivingSummary,
  drivingViolations,
  encodeDrivingCursor,
  tripDrivingScore,
  UNASSIGNED,
} from './index.js';

/**
 * The driving fixtures are internally consistent, not just well-shaped (shape
 * is the contract suite's job): every row's score recomputes from its own
 * criteria cells, the feed sorts newest-first, and the map counts every
 * violation while pinning only the ones with coordinates.
 */
const TO = new Date().toISOString();
const FROM = new Date(Date.now() - 31 * 24 * 3_600_000).toISOString();

const recomputed = (distanceKm: number, cost: number): number | null =>
  distanceKm < 10
    ? null
    : Math.round(Math.min(100, Math.max(0, (100 * (distanceKm - cost)) / distanceKm)));

describe('driving fixtures', () => {
  it('scores every row from its own criteria cells', () => {
    for (const by of ['driver', 'vehicle', 'fleet'] as const) {
      const { rows } = drivingSummary(by, FROM, TO);
      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows) {
        const cost = Object.values(row.criteria).reduce((sum, c) => sum + c.cost, 0);
        // Summed in a different order: float noise grows with a fleet-sized cost.
        expect(row.cost).toBeCloseTo(cost, 6);
        expect(row.score).toBe(recomputed(row.distanceKm, cost));
      }
      const ranked = rows.filter((r) => r.score !== null);
      expect(
        [...ranked].sort((a, b) => (a.score as number) - (b.score as number)).map((r) => r.id)
      ).toEqual(ranked.map((r) => r.id));
    }
  });

  it('covers all four criteria and shares sum to one', () => {
    const { criteria } = drivingSummary('driver', FROM, TO);
    expect(criteria.map((c) => c.slug)).toEqual(DRIVING_CRITERIA.map((c) => c.slug));
    const total = criteria.reduce((sum, c) => sum + c.share, 0);
    expect(total).toBeCloseTo(1, 10);
    expect(drivingCriteriaMeta({})).toHaveLength(4);
  });

  it('lists violations newest-first with a working cursor', () => {
    const all = drivingViolations(FROM, TO);
    expect(all.length).toBeGreaterThan(0);
    for (let i = 1; i < all.length; i++) {
      expect(all[i - 1].dateTime >= all[i].dateTime).toBe(true);
    }
    const limit = 5;
    const first = all.slice(0, limit);
    const last = first[first.length - 1];
    const cursor = encodeDrivingCursor(`${last.dateTime}|${last.id}`);
    const decoded = decodeDrivingCursor(cursor);
    expect(decoded).toEqual({ begin: last.dateTime, id: last.id });
    const rest = all.filter(
      (v) => v.dateTime < decoded!.begin || (v.dateTime === decoded!.begin && v.id < decoded!.id)
    );
    expect(rest).toEqual(all.slice(limit));
  });

  it('counts every violation on the map but pins only located ones', () => {
    const feed = drivingViolations(FROM, TO);
    const { pins, total } = drivingMap(FROM, TO);
    expect(total).toBe(feed.length);
    expect(pins.reduce((sum, p) => sum + p.count, 0)).toBeLessThanOrEqual(total);
  });

  it('buckets days that add up to the summary', () => {
    const days = drivingDaily(FROM, TO);
    expect(days.length).toBeGreaterThan(0);
    const { rows } = drivingSummary('fleet', FROM, TO);
    const dayDistance = days.reduce((sum, d) => sum + d.distanceKm, 0);
    expect(dayDistance).toBeCloseTo(rows[0].distanceKm, 6);
  });

  it('renumbers colours over the requested criteria, like the API', () => {
    const { criteria } = drivingSummary('fleet', FROM, TO, { criteria: ['harsh-braking'] });
    expect(criteria).toEqual([expect.objectContaining({ slug: 'harsh-braking', colorIndex: 0 })]);
  });

  it('reads driverIds=unassigned as "no driver", the ranking row it came from', () => {
    const rows = drivingSummary('driver', FROM, TO).rows;
    const scoped = drivingSummary('driver', FROM, TO, { driverIds: [UNASSIGNED] }).rows;
    expect(scoped.map((r) => r.id)).toEqual(
      rows.some((r) => r.id === UNASSIGNED) ? [UNASSIGNED] : []
    );
  });

  it('scores a single trip without NaN', () => {
    for (const trip of logbook.slice(0, 10)) {
      const score = tripDrivingScore(trip.id);
      if (!score) throw new Error(`no score for ${trip.id}`);
      expect(score.tripId).toBe(trip.id);
      expect(Number.isFinite(score.cost)).toBe(true);
      expect(score.score === null || Number.isFinite(score.score)).toBe(true);
      expect(Object.values(score.criteria).reduce((sum, c) => sum + c.cost, 0)).toBeCloseTo(
        score.cost,
        10
      );
    }
  });
});
