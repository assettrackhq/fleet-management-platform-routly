import { describe, expect, it } from 'vitest';
import { vehicles } from '../data';
import { ecoFleet } from '../eco';
import { fuelOverview } from '../operations';
import { logbook } from '../timeline';
import { dayWindow, lastDays } from './demoApi';

/**
 * The demo dataset is shown to customers, so any two figures they compare must
 * agree. Previously each stat was an independent random draw, which produced
 * vehicles with twelve trips and zero kilometres.
 */
describe('demo fleet is internally consistent', () => {
  it('never reports distance without trips, or trips without distance', () => {
    for (const v of vehicles) {
      const s = v.todayStats!;
      if (s.trips === 0) expect(s.distance).toBe(0);
      if (s.distance > 0) expect(s.trips).toBeGreaterThan(0);
    }
  });

  // Both of the next two are claims about an engine, so they are asked of the
  // assets that have one. A trailer covers the same kilometres as the tractor
  // pulling it and burns none of its own.
  const powered = vehicles.filter((v) => v.assetClass !== 'UNPOWERED');

  it('burns fuel if and only if it drove', () => {
    for (const v of powered) {
      const s = v.todayStats!;
      if (s.distance === 0) expect(s.fuelUsed ?? 0).toBe(0);
      else expect(s.fuelUsed ?? 0).toBeGreaterThan(0);
    }
  });

  it('burns nothing at all without an engine', () => {
    const towed = vehicles.filter((v) => v.assetClass === 'UNPOWERED');
    expect(towed.length).toBeGreaterThan(0);
    for (const v of towed) expect(v.todayStats?.fuelUsed ?? 0).toBe(0);
  });

  it('keeps consumption in a plausible band for the class', () => {
    for (const v of powered) {
      const s = v.todayStats!;
      if (!s.distance) continue;
      const per100 = ((s.fuelUsed ?? 0) / s.distance) * 100;
      expect(per100).toBeGreaterThan(5);
      expect(per100).toBeLessThan(45);
    }
  });

  it('gives every logbook trip a fuel figure for an engine, and none for a trailer', () => {
    const towedIds = new Set(vehicles.filter((v) => v.assetClass === 'UNPOWERED').map((v) => v.id));
    expect(logbook.some((t) => towedIds.has(t.vehicleId))).toBe(true);
    for (const t of logbook) {
      if (towedIds.has(t.vehicleId)) expect(t.fuelUsed).toBeNull();
      else if (t.distance > 0) {
        const per100 = ((t.fuelUsed ?? 0) / t.distance) * 100;
        expect(per100).toBeGreaterThan(5);
        expect(per100).toBeLessThan(45);
      }
    }
  });

  it('never shows a top speed below the average', () => {
    for (const v of vehicles) {
      const s = v.todayStats!;
      expect(s.maxSpeed).toBeGreaterThanOrEqual(s.avgSpeed);
    }
  });

  it('keeps the tank between 0 and 100 per cent', () => {
    for (const v of vehicles) {
      const level = v.lastPosition!.fuelLevel ?? 0;
      expect(level).toBeGreaterThanOrEqual(0);
      expect(level).toBeLessThanOrEqual(100);
    }
  });

  it('places every vehicle on the road network around Warsaw, not in a random box', () => {
    for (const v of vehicles) {
      const { lat, lon } = v.lastPosition!;
      expect(lat).toBeGreaterThan(52.1);
      expect(lat).toBeLessThan(52.45);
      expect(lon).toBeGreaterThan(20.8);
      expect(lon).toBeLessThan(21.2);
    }
  });
});

/**
 * Analytics used to ignore `from`/`to` and redraw on every request, so the
 * same screen showed a different total each time it refreshed and thirty days
 * reported the same fuel as one. Both make a comparison against the previous
 * period meaningless, which is the reading most of these numbers are for.
 * They now sum the logbook's trips in the window (`tripCoherence.test.ts`
 * holds them to it), so the windows here sit inside the demo's fourteen days.
 */
describe('analytics answer the window they were asked about', () => {
  const week = lastDays(7);
  const before = { from: dayWindow(13).from, to: dayWindow(7).to };
  const fortnight = lastDays(14);

  it('gives the same answer to the same question', () => {
    expect(fuelOverview('vehicle', week.from, week.to).totals.fuelConsumed).toBe(
      fuelOverview('vehicle', week.from, week.to).totals.fuelConsumed
    );
    expect(ecoFleet(week.from, week.to).avgEcoScore).toBe(ecoFleet(week.from, week.to).avgEcoScore);
  });

  it('grows what accumulates with the length of the window', () => {
    const sevenDays = fuelOverview('vehicle', week.from, week.to).totals.fuelConsumed;
    const fourteenDays = fuelOverview('vehicle', fortnight.from, fortnight.to).totals.fuelConsumed;
    expect(fourteenDays).toBeGreaterThan(sevenDays * 1.5);
  });

  it('does not answer the previous period with this one', () => {
    expect(fuelOverview('vehicle', before.from, before.to).totals.fuelConsumed).not.toBe(
      fuelOverview('vehicle', week.from, week.to).totals.fuelConsumed
    );
    expect(ecoFleet(before.from, before.to).totals.distanceKm).not.toBe(
      ecoFleet(week.from, week.to).totals.distanceKm
    );
  });

  it('groups by date into one row per day, in order, that add up to the total', () => {
    const byDate = fuelOverview('date', week.from, week.to);
    expect(byDate.rows).toHaveLength(7);
    expect(byDate.rows.map((r) => r.date)).toEqual([...byDate.rows.map((r) => r.date)].sort());
    const summed = byDate.rows.reduce((a, r) => a + r.fuelConsumed, 0);
    expect(summed).toBeCloseTo(byDate.totals.fuelConsumed, 0);
  });

  it('reports one fleet, not two: eco distance and litres are the fuel screen ones', () => {
    const fuel = fuelOverview('vehicle', week.from, week.to).totals;
    const eco = ecoFleet(week.from, week.to).totals;
    expect(eco.distanceKm).toBe(fuel.distance);
    expect(eco.fuelConsumedLiters).toBe(fuel.fuelConsumed);
  });

  it('keeps hours and kilometres in the same universe', () => {
    const { totals } = ecoFleet(week.from, week.to);
    const kmPerHour = totals.distanceKm / (totals.durationSec / 3600);
    expect(kmPerHour).toBeGreaterThan(30);
    expect(kmPerHour).toBeLessThan(100);
  });

  it('keeps a score a score however long the window', () => {
    for (const range of [week, before, fortnight]) {
      const score = ecoFleet(range.from, range.to).avgEcoScore!;
      expect(score).toBeGreaterThanOrEqual(35);
      expect(score).toBeLessThanOrEqual(99);
    }
  });

  it('reports nothing driven before the first day of the demo, rather than an estimate', () => {
    const { from } = dayWindow(60);
    const { to } = dayWindow(30);
    expect(fuelOverview('vehicle', from, to).totals).toMatchObject({ distance: 0, fillCount: 0 });
    expect(ecoFleet(from, to)).toMatchObject({ tripCount: 0, avgEcoScore: null });
  });
});
