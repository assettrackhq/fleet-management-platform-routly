import { describe, expect, it } from 'vitest';
import { createVehicleSchema, updateVehicleSchema } from '../schemas.js';

const base = { name: 'Truck', plateNumber: 'PROFILE 217' };

describe('vehicle profile validation', () => {
  it.each([
    'Euro 1',
    'Euro 2',
    'Euro 3',
    'Euro 4',
    'Euro 5a',
    'Euro 5b',
    'Euro 6b',
    'Euro 6c',
    'Euro 6d-Temp',
    'Euro 6d',
    'Euro 6e',
    'Euro 7',
    'Tier 0',
    'Tier 1',
    'Tier 2',
    'Tier 3',
    'Tier 4',
    'LEV',
    'ZEV',
  ])('accepts the supported emission standard %s', (emissionStandard) => {
    expect(createVehicleSchema.parse({ ...base, emissionStandard }).emissionStandard).toBe(
      emissionStandard
    );
  });

  it.each(['Euro 6', 'Euro 8', 'Euro 6d-temp', 'Tier 5', 'Euro 6d extra', ''])(
    'rejects unsupported emission standard %s',
    (emissionStandard) => {
      expect(updateVehicleSchema.safeParse({ emissionStandard }).success).toBe(false);
    }
  );

  it.each([
    ['grossWeightKg', 1_000_000],
    ['lengthMm', 100_000],
    ['widthMm', 20_000],
    ['heightMm', 20_000],
  ])('requires bounded positive integer %s on create and update', (field, max) => {
    for (const value of [1, max, null]) {
      expect(createVehicleSchema.safeParse({ ...base, [field]: value }).success).toBe(true);
      expect(updateVehicleSchema.safeParse({ [field]: value }).success).toBe(true);
    }
    for (const value of [0, -1, 1.5, Number(max) + 1]) {
      expect(createVehicleSchema.safeParse({ ...base, [field]: value }).success).toBe(false);
      expect(updateVehicleSchema.safeParse({ [field]: value }).success).toBe(false);
    }
  });

  it('accepts all ownership statuses, allows clearing and rejects unknown values', () => {
    for (const ownershipStatus of ['OWNED', 'FINANCE_LEASE', 'OPERATING_LEASE', null]) {
      expect(updateVehicleSchema.safeParse({ ownershipStatus }).success).toBe(true);
    }
    expect(updateVehicleSchema.safeParse({ ownershipStatus: 'RENTED' }).success).toBe(false);
    expect(updateVehicleSchema.parse({ emissionStandard: null })).toEqual({
      emissionStandard: null,
    });
  });
});
