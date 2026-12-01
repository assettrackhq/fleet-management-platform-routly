import type { TelemetryStats } from 'fleet-telematics-engine';
import { describe, expect, it } from 'vitest';
import { mergeStats } from '../windowedStats.js';

const part = (over: Partial<TelemetryStats>): TelemetryStats => ({
  points: 2,
  max_speed: 50,
  avg_speed: 40,
  distance: 10,
  engine_hours: null,
  first_timestamp: '2026-10-21 08:00:00.000',
  last_timestamp: '2026-10-21 09:00:00.000',
  first_fuel: 0,
  last_fuel: 0,
  avg_fuel: 0,
  fuel_points: 0,
  ...over,
});

describe('mergeStats', () => {
  it('is the stats themselves for one segment, and nothing for none', () => {
    const only = part({});
    expect(mergeStats([only])).toBe(only);
    expect(mergeStats([])).toBeNull();
  });

  it('adds counters, weights the averages, and takes the fuel level at each end', () => {
    const merged = mergeStats([
      part({
        points: 1,
        max_speed: 41,
        avg_speed: 41,
        distance: 5,
        fuel_points: 1,
        first_fuel: 50,
        last_fuel: 50,
        avg_fuel: 50,
      }),
      part({
        points: 3,
        max_speed: 81,
        avg_speed: 61,
        distance: 60,
        engine_hours: 2,
        first_timestamp: '2026-10-21 12:00:00.000',
        last_timestamp: '2026-10-21 20:00:00.000',
        fuel_points: 2,
        first_fuel: 80,
        last_fuel: 70,
        avg_fuel: 75,
      }),
    ]);
    expect(merged).toMatchObject({
      points: 4,
      max_speed: 81,
      avg_speed: 56,
      distance: 65,
      engine_hours: 2,
      first_timestamp: '2026-10-21 08:00:00.000',
      last_timestamp: '2026-10-21 20:00:00.000',
      first_fuel: 50,
      last_fuel: 70,
      fuel_points: 3,
    });
    expect(merged?.avg_fuel).toBeCloseTo(66.67, 1);
  });

  it('leaves the fuel level at zero when no segment measured it', () => {
    expect(mergeStats([part({}), part({})])).toMatchObject({
      first_fuel: 0,
      last_fuel: 0,
      fuel_points: 0,
    });
  });
});
