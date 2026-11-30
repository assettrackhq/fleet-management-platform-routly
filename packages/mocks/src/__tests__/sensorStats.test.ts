import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { categoryOf } from '../data';
import { server } from '../node.js';
import { get, type TripRow } from './demoApi';

/**
 * The demo's sensor statistics (#265) have to read as the same trips the
 * rest of the row describes: the fuel counter burns what the trip's own fuel
 * figure says, the sensor odometer covers about its distance, the engine ran
 * for its duration — and a trailer, which has no engine, answers nothing for
 * one.
 */

beforeAll(() => server.listen());
afterAll(() => server.close());

type Stats = Record<string, { value: number | null; unit: string | null }>;
interface StatRow extends TripRow {
  fuelUsed: number | null;
  sensorStats?: Stats;
}

const KEYS =
  'fuel_consumed.delta,mileage.delta,ignition.timeOn,fuel_level.initial,fuel_level.final';

describe('demo sensor statistics', () => {
  it('leaves them out unless asked', async () => {
    const page = await get<{ data: StatRow[] }>('/v1/trips?limit=5');
    expect(page.data[0]).not.toHaveProperty('sensorStats');
  });

  it('agree with the trip they are read over', async () => {
    const page = await get<{ data: StatRow[] }>(`/v1/trips?limit=200&sensorStats=${KEYS}`);
    expect(page.data.length).toBeGreaterThan(0);
    for (const trip of page.data) {
      const stats = trip.sensorStats as Stats;
      expect(Object.keys(stats)).toEqual(KEYS.split(','));
      const cat = categoryOf.get(trip.vehicleId);
      if (cat === 'trailer') {
        expect(stats['ignition.timeOn'].value).toBeNull();
        expect(stats['fuel_consumed.delta'].value).toBeNull();
        continue;
      }
      expect(stats['ignition.timeOn']).toEqual({ value: trip.duration, unit: 's' });
      if (cat !== 'pickup') expect(stats['fuel_consumed.delta'].value).toBe(trip.fuelUsed);
      const mileage = stats['mileage.delta'].value ?? 0;
      expect(Math.abs(mileage - trip.distance)).toBeLessThanOrEqual(trip.distance * 0.02 + 0.1);
      const { value: initial } = stats['fuel_level.initial'];
      const { value: final } = stats['fuel_level.final'];
      expect(final).toBeLessThanOrEqual(initial as number);
    }
  });

  it('answer the trip detail with what the list answers for the same trip', async () => {
    const page = await get<{ data: StatRow[] }>(`/v1/trips?limit=20&sensorStats=${KEYS}`);
    expect(page.data.length).toBeGreaterThan(0);
    for (const trip of page.data) {
      const detail = await get<StatRow>(`/v1/trips/${trip.id}?sensorStats=${KEYS}`);
      expect(detail.sensorStats).toEqual(trip.sensorStats);
    }
    const plain = await get<StatRow>(`/v1/trips/${page.data[0].id}`);
    expect(plain).not.toHaveProperty('sensorStats');
  });

  it('answer journal rows with a window, and a moment with nothing', async () => {
    const page = await get<{
      data: { end: string | null; active: boolean; source: string; sensorStats: Stats }[];
    }>('/v1/events/journal?limit=200&sensorStats=ignition.timeOn');
    const moments = page.data.filter((row) => row.end === null && !row.active);
    for (const row of moments) expect(row.sensorStats['ignition.timeOn'].value).toBeNull();
    expect(page.data.some((row) => row.sensorStats['ignition.timeOn'].value !== null)).toBe(true);
  });
});
