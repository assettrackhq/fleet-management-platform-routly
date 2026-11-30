import { describe, expect, it } from 'vitest';
import { computeLPer100Km, resolveDistanceKm } from '../../services/fuel/utils.js';

/**
 * Where trackers send no odometer, fuel analytics showed litres consumed and
 * 0 km driven on every row, so efficiency and cost per kilometre were blank:
 * distance came only from `max(mileage) - min(mileage)`.
 */
describe('fuel: distance for the window', () => {
  it('uses the odometer when the device reports one', () => {
    expect(resolveDistanceKm(120.5, 98)).toBe(120.5);
  });

  it('falls back to the trip log when the odometer is silent', () => {
    expect(resolveDistanceKm(0, 98)).toBe(98);
    expect(resolveDistanceKm(undefined, 98)).toBe(98);
  });

  it('falls back when the odometer went backwards', () => {
    // A reset or roll-over mid-window; the trip log is the sounder number.
    expect(resolveDistanceKm(-4200, 98)).toBe(98);
  });

  it('reports zero when neither source has anything', () => {
    expect(resolveDistanceKm(0, 0)).toBe(0);
    expect(resolveDistanceKm(undefined, undefined)).toBe(0);
  });

  it('turns a recovered distance into a real efficiency figure', () => {
    const distance = resolveDistanceKm(0, 250);
    expect(computeLPer100Km(50, distance)).toBe(20);
    // Before the fallback this was the whole problem: no distance, no metric.
    expect(computeLPer100Km(50, resolveDistanceKm(0, 0))).toBeNull();
    // Distance without fuel is a vehicle with no probe, not one that burnt nothing.
    expect(computeLPer100Km(0, 120)).toBeNull();
  });
});
