import {
  DriversQueryParamsSchema as driversQuerySchema,
  UpdateDriverSchema as updateDriverSchema,
} from '@routly/shared';
import { describe, expect, it } from 'vitest';
import { COLLECTION_MAX_LIMIT } from '../../schemas/common.js';
import { driverIdParam } from '../drivers/schemas.js';

/**
 * The real schemas, imported. These were retyped here as "copied for testing",
 * and a test of a copy passes whatever the route does.
 */

describe('Driver Validation Schemas', () => {
  describe('Drivers Query Schema', () => {
    it('accepts empty query with defaults', () => {
      const result = driversQuerySchema.safeParse({});
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(1);
        expect(result.data.limit).toBe(20);
      }
    });

    it('accepts valid pagination params', () => {
      const result = driversQuerySchema.safeParse({
        page: 5,
        limit: 50,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(5);
        expect(result.data.limit).toBe(50);
      }
    });

    it('coerces string numbers to numbers', () => {
      const result = driversQuerySchema.safeParse({
        page: '3',
        limit: '25',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.page).toBe(3);
        expect(result.data.limit).toBe(25);
      }
    });

    it('rejects page less than 1', () => {
      const result = driversQuerySchema.safeParse({
        page: 0,
      });
      expect(result.success).toBe(false);
    });

    it('caps limit at the collection ceiling the other lists share', () => {
      expect(driversQuerySchema.safeParse({ limit: COLLECTION_MAX_LIMIT }).success).toBe(true);
      expect(driversQuerySchema.safeParse({ limit: COLLECTION_MAX_LIMIT + 1 }).success).toBe(false);
    });

    it('rejects limit less than 1', () => {
      const result = driversQuerySchema.safeParse({
        limit: 0,
      });
      expect(result.success).toBe(false);
    });

    it('accepts search string', () => {
      const result = driversQuerySchema.safeParse({
        search: 'John',
      });
      expect(result.success).toBe(true);
    });

    it('coerces isActive string to boolean', () => {
      const result = driversQuerySchema.safeParse({
        isActive: 'true',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.isActive).toBe(true);
      }
    });
  });

  describe('Update Driver Schema', () => {
    it('accepts partial update with only name', () => {
      const result = updateDriverSchema.safeParse({
        name: 'Jane Doe',
      });
      expect(result.success).toBe(true);
    });

    it('accepts partial update with only phone', () => {
      const result = updateDriverSchema.safeParse({
        phone: '+9876543210',
      });
      expect(result.success).toBe(true);
    });

    it('accepts empty update', () => {
      const result = updateDriverSchema.safeParse({});
      expect(result.success).toBe(true);
    });

    it('still validates constraints on partial update', () => {
      const result = updateDriverSchema.safeParse({
        name: '', // Empty name should still be invalid when provided
      });
      expect(result.success).toBe(false);
    });
  });

  describe('Driver ID Param', () => {
    it('accepts a UUIDv7', () => {
      const result = driverIdParam.safeParse({
        id: '019a8ca0-1234-7000-8000-000000000001',
      });
      expect(result.success).toBe(true);
    });

    it('rejects a malformed ID', () => {
      const result = driverIdParam.safeParse({
        id: 'not-a-uuid',
      });
      expect(result.success).toBe(false);
    });

    it('rejects the old CUID format', () => {
      const result = driverIdParam.safeParse({
        id: 'clh1234567890abcdefghijkl',
      });
      expect(result.success).toBe(false);
    });

    it('rejects empty string', () => {
      const result = driverIdParam.safeParse({
        id: '',
      });
      expect(result.success).toBe(false);
    });
  });
});
