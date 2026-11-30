import { describe, expect, it } from 'vitest';
import { createVehicleSchema } from '../vehicles/schemas.js';

/**
 * The real schemas, imported. These were retyped here as "copied for testing",
 * and the copy had drifted from the route (it capped `limit` at 100 where the
 * route allows COLLECTION_MAX_LIMIT), so it passed whatever the route did.
 */

describe('Vehicle Validation Schemas', () => {
  describe('Create Vehicle Schema', () => {
    it('accepts minimal valid vehicle', () => {
      const result = createVehicleSchema.safeParse({
        name: 'Test Vehicle',
        plateNumber: 'ABC123',
      });
      expect(result.success).toBe(true);
    });

    it('accepts full valid vehicle', () => {
      const result = createVehicleSchema.safeParse({
        name: 'BMW X5',
        plateNumber: 'AB1234CD',
        brand: 'BMW',
        model: 'X5',
        year: 2023,
        color: 'Black',
        vin: '1HGBH41JXMN109186',
        fuelTankVolume: 85,
        initialMileage: 50000,
        speedLimit: 120,
      });
      expect(result.success).toBe(true);
    });

    it('rejects empty name', () => {
      const result = createVehicleSchema.safeParse({
        name: '',
        plateNumber: 'ABC123',
      });
      expect(result.success).toBe(false);
    });

    it('rejects name over 100 chars', () => {
      const result = createVehicleSchema.safeParse({
        name: 'A'.repeat(101),
        plateNumber: 'ABC123',
      });
      expect(result.success).toBe(false);
    });

    it('rejects year before 1900', () => {
      const result = createVehicleSchema.safeParse({
        name: 'Old Car',
        plateNumber: 'ABC123',
        year: 1899,
      });
      expect(result.success).toBe(false);
    });

    it('rejects year after 2100', () => {
      const result = createVehicleSchema.safeParse({
        name: 'Future Car',
        plateNumber: 'ABC123',
        year: 2101,
      });
      expect(result.success).toBe(false);
    });

    it('rejects fuelTankVolume over 1000', () => {
      const result = createVehicleSchema.safeParse({
        name: 'Tank',
        plateNumber: 'ABC123',
        fuelTankVolume: 1001,
      });
      expect(result.success).toBe(false);
    });

    it('rejects negative fuelTankVolume', () => {
      const result = createVehicleSchema.safeParse({
        name: 'Vehicle',
        plateNumber: 'ABC123',
        fuelTankVolume: -1,
      });
      expect(result.success).toBe(false);
    });

    it('rejects speedLimit over 300', () => {
      const result = createVehicleSchema.safeParse({
        name: 'Fast Car',
        plateNumber: 'ABC123',
        speedLimit: 301,
      });
      expect(result.success).toBe(false);
    });

    it('accepts speedLimit of 0', () => {
      const result = createVehicleSchema.safeParse({
        name: 'Slow Car',
        plateNumber: 'ABC123',
        speedLimit: 0,
      });
      expect(result.success).toBe(true);
    });

    it('accepts valid CUID for driverId', () => {
      const result = createVehicleSchema.safeParse({
        name: 'Vehicle',
        plateNumber: 'ABC123',
        driverId: 'e5248358-6274-505d-9fc5-e96e60d8c683',
      });
      expect(result.success).toBe(true);
    });
  });
});
