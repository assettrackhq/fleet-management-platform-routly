import { describe, expect, it } from 'vitest';
import { DEFAULT_SENSOR_CONFIG, VALIDATION_LIMITS } from '../../constants/trackerPresets.js';
import type { FlespiMessage } from '../../types/index.js';
import { normalizeMileage } from '../normalizer/transformers.js';

/**
 * A reading captured from a real device. Read as kilometres it exceeds
 * MAX_MILEAGE_KM and the transform returns null, so every stored point has
 * mileage 0. Read as metres it is an ordinary odometer.
 */
const REAL_READING = 39_889_157;

describe('default mileage unit', () => {
  it('accepts a real fleet odometer reading', () => {
    const msg = { 'trip.mileage': REAL_READING } as unknown as FlespiMessage;
    const km = normalizeMileage(msg, DEFAULT_SENSOR_CONFIG);
    expect(km).not.toBeNull();
    expect(km).toBeCloseTo(39_889.16, 1);
  });

  it('would have been rejected as kilometres', () => {
    expect(REAL_READING).toBeGreaterThan(VALIDATION_LIMITS.MAX_MILEAGE_KM);
    const msg = { 'trip.mileage': REAL_READING } as unknown as FlespiMessage;
    const asKm = normalizeMileage(msg, {
      ...DEFAULT_SENSOR_CONFIG,
      mileage: { source: 'trip.mileage', unit: 'km' },
    });
    expect(asKm).toBeNull();
  });

  it('returns null when the device sends no odometer field at all', () => {
    const msg = { 'position.speed': 0 } as unknown as FlespiMessage;
    expect(normalizeMileage(msg, DEFAULT_SENSOR_CONFIG)).toBeNull();
  });

  it('ignores the per-message distance field, which is not an odometer', () => {
    const msg = { 'custom.odo': 0 } as unknown as FlespiMessage;
    expect(normalizeMileage(msg, DEFAULT_SENSOR_CONFIG)).toBeNull();
  });
});
