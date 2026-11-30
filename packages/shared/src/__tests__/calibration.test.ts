import { describe, expect, it } from 'vitest';
import { CalibrationSchema, isUsableCalibration } from '../types/vehicles.js';

describe('isUsableCalibration', () => {
  it('accepts a table that can be interpolated', () => {
    expect(
      isUsableCalibration([
        { raw: 100, liters: 0 },
        { raw: 900, liters: 200 },
      ])
    ).toBe(true);
  });

  it('rejects the { x, y } shape the vehicle form used to save', () => {
    // Two points, so the old length check passed. Interpolating them produced
    // `undefined`, which slipped through the range check and was stored as NaN.
    expect(
      isUsableCalibration([
        { x: 100, y: 0 },
        { x: 900, y: 200 },
      ])
    ).toBe(false);
  });

  it('rejects a table with nothing to span', () => {
    expect(isUsableCalibration([{ raw: 100, liters: 0 }])).toBe(false);
    expect(
      isUsableCalibration([
        { raw: 100, liters: 0 },
        { raw: 100, liters: 200 },
      ])
    ).toBe(false);
  });

  it('rejects values that are not finite numbers', () => {
    expect(
      isUsableCalibration([
        { raw: Number.NaN, liters: 0 },
        { raw: 900, liters: 200 },
      ])
    ).toBe(false);
    expect(
      isUsableCalibration([
        { raw: 100, liters: -1 },
        { raw: 900, liters: 200 },
      ])
    ).toBe(false);
    expect(isUsableCalibration(undefined)).toBe(false);
    expect(isUsableCalibration('not a table')).toBe(false);
  });

  it('agrees with the schema on what a valid table looks like', () => {
    const valid = [
      { raw: 100, liters: 0 },
      { raw: 900, liters: 200 },
    ];
    const invalid = [
      { x: 100, y: 0 },
      { x: 900, y: 200 },
    ];

    expect(CalibrationSchema.safeParse(valid).success).toBe(isUsableCalibration(valid));
    expect(CalibrationSchema.safeParse(invalid).success).toBe(isUsableCalibration(invalid));
  });
});
