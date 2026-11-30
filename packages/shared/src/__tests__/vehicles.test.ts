import { describe, expect, it } from 'vitest';
import { VehicleStatusSchema, VehiclesQueryParamsSchema } from '../types/vehicles.js';

describe('VehicleStatusSchema', () => {
  it('rejects unknown status values (e.g. the UI-only "stopped" alias)', () => {
    expect(() => VehicleStatusSchema.parse('stopped')).toThrow();
    expect(() => VehicleStatusSchema.parse('nope')).toThrow();
  });
});

describe('VehiclesQueryParamsSchema', () => {
  it('applies defaults when fields are omitted', () => {
    const parsed = VehiclesQueryParamsSchema.parse({});
    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(20);
  });

  it('coerces numeric strings to numbers', () => {
    const parsed = VehiclesQueryParamsSchema.parse({ page: '3', limit: '50' });
    expect(parsed.page).toBe(3);
    expect(parsed.limit).toBe(50);
  });

  it('enforces the maximum page size', () => {
    expect(() => VehiclesQueryParamsSchema.parse({ limit: '1000' })).toThrow();
  });

  it('rejects an invalid status filter', () => {
    expect(() => VehiclesQueryParamsSchema.parse({ status: 'stopped' })).toThrow();
  });
});
