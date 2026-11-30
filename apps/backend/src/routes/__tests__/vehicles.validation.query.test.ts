import { describe, expect, it } from 'vitest';
import {
  driverAssignSchema as assignDriverSchema,
  vehicleQuerySchema,
  vinSchema,
} from '../vehicles/schemas.js';

/**
 * The real schemas, imported. These were retyped here as "copied for testing",
 * and the copy had drifted from the route (it capped `limit` at 100 where the
 * route allows COLLECTION_MAX_LIMIT), so it passed whatever the route did.
 */

describe('Vehicle Validation Schemas', () => {
  describe('VIN Validation', () => {
    it('accepts valid VIN', () => {
      const result = vinSchema.safeParse('1HGBH41JXMN109186');
      expect(result.success).toBe(true);
    });

    it('rejects VIN with invalid characters (I, O, Q)', () => {
      const result = vinSchema.safeParse('1HGBH41IXMN109186'); // Contains I
      expect(result.success).toBe(false);
    });

    it('rejects VIN with wrong length', () => {
      const result = vinSchema.safeParse('1HGBH41JXMN10918'); // 16 chars
      expect(result.success).toBe(false);
    });

    it('accepts null VIN', () => {
      const result = vinSchema.safeParse(null);
      expect(result.success).toBe(true);
    });

    it('accepts undefined VIN', () => {
      const result = vinSchema.safeParse(undefined);
      expect(result.success).toBe(true);
    });

    it('rejects lowercase VIN', () => {
      const result = vinSchema.safeParse('1hgbh41jxmn109186');
      expect(result.success).toBe(false);
    });
  });

  describe('Vehicle Query Schema', () => {
    it('accepts valid CUIDs for groupId and driverId', () => {
      const result = vehicleQuerySchema.safeParse({
        groupId: 'e5248358-6274-505d-9fc5-e96e60d8c683',
        driverId: 'e5248358-6274-505d-9fc5-e96e60d8c683',
      });
      expect(result.success).toBe(true);
    });

    it('rejects invalid groupId', () => {
      const result = vehicleQuerySchema.safeParse({
        groupId: 'not-a-cuid',
      });
      expect(result.success).toBe(false);
    });

    it('rejects invalid driverId', () => {
      const result = vehicleQuerySchema.safeParse({
        driverId: 'not-a-cuid',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('Assign Driver Schema', () => {
    it('accepts valid CUID driverId', () => {
      const result = assignDriverSchema.safeParse({
        driverId: 'e5248358-6274-505d-9fc5-e96e60d8c683',
      });
      expect(result.success).toBe(true);
    });

    it('rejects non-CUID driverId', () => {
      const result = assignDriverSchema.safeParse({
        driverId: 'not-a-cuid',
      });
      expect(result.success).toBe(false);
    });

    it('rejects empty driverId', () => {
      const result = assignDriverSchema.safeParse({
        driverId: '',
      });
      expect(result.success).toBe(false);
    });

    it('rejects missing driverId', () => {
      const result = assignDriverSchema.safeParse({});
      expect(result.success).toBe(false);
    });

    it('rejects null driverId', () => {
      const result = assignDriverSchema.safeParse({
        driverId: null,
      });
      expect(result.success).toBe(false);
    });
  });
});
