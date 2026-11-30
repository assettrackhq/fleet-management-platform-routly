import { TripType } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { tripsQuerySchema, updateTripSchema } from '../trips/schemas.js';

/**
 * The real schemas, imported.
 *
 * These were retyped here, "copied from trips routes for testing", and the copy
 * had already drifted: the live `tripsQuerySchema` is built from
 * `createPaginationSchema` and carries `vehicleIds` and `tripTypes`, neither of
 * which the copy knew about. A test of a copy passes whatever the route does.
 */

describe('Trip Validation Schemas', () => {
  describe('Trips Query Schema', () => {
    it('uses defaults for empty query', () => {
      const result = tripsQuerySchema.parse({});
      expect(result.cursor).toBeUndefined();
      expect(result.limit).toBe(25);
    });

    it('coerces string numbers', () => {
      const result = tripsQuerySchema.parse({ cursor: 'abc', limit: '50' });
      expect(result.cursor).toBe('abc');
      expect(result.limit).toBe(50);
    });

    it('rejects limit over 100', () => {
      const result = tripsQuerySchema.safeParse({ limit: 101 });
      expect(result.success).toBe(false);
    });

    it('accepts valid TripType', () => {
      const result = tripsQuerySchema.safeParse({ tripType: 'BUSINESS' });
      expect(result.success).toBe(true);
      expect(result.data?.tripType).toBe('BUSINESS');
    });

    it('rejects invalid TripType', () => {
      const result = tripsQuerySchema.safeParse({ tripType: 'INVALID' });
      expect(result.success).toBe(false);
    });

    it('coerces ISO date strings to Date', () => {
      const result = tripsQuerySchema.parse({
        from: '2024-01-01T00:00:00Z',
        to: '2024-01-31T23:59:59Z',
      });
      expect(result.from).toBeInstanceOf(Date);
      expect(result.to).toBeInstanceOf(Date);
    });
  });

  describe('Update Trip Schema', () => {
    it('accepts valid tripType update', () => {
      const result = updateTripSchema.safeParse({ tripType: 'BUSINESS' });
      expect(result.success).toBe(true);
    });

    it('accepts all valid trip types', () => {
      // From the enum, not a copy of it: a new TripType used to leave this
      // passing while testing four of five.
      for (const type of Object.values(TripType)) {
        const result = updateTripSchema.safeParse({ tripType: type });
        expect(result.success).toBe(true);
      }
    });

    it('accepts tripCategory up to 100 chars', () => {
      const result = updateTripSchema.safeParse({ tripCategory: 'Client Visit' });
      expect(result.success).toBe(true);
    });

    it('rejects tripCategory over 100 chars', () => {
      const result = updateTripSchema.safeParse({ tripCategory: 'A'.repeat(101) });
      expect(result.success).toBe(false);
    });

    it('accepts tags array', () => {
      const result = updateTripSchema.safeParse({ tags: ['urgent', 'client'] });
      expect(result.success).toBe(true);
    });

    it('accepts valid mileageRate', () => {
      const result = updateTripSchema.safeParse({ mileageRate: 0.58 });
      expect(result.success).toBe(true);
    });

    it('rejects negative mileageRate', () => {
      const result = updateTripSchema.safeParse({ mileageRate: -0.5 });
      expect(result.success).toBe(false);
    });

    it('takes a customer or project id in whatever shape the operator uses', () => {
      // These point into the operator's own systems; there is no Customer or
      // Project table here to generate a cuid. Requiring one meant an invoicing
      // system numbering customers `ACME-0042` could not save a trip against it.
      expect(updateTripSchema.safeParse({ customerId: 'ACME-0042' }).success).toBe(true);
      expect(updateTripSchema.safeParse({ projectId: '2026-Q3/roadworks' }).success).toBe(true);
      expect(updateTripSchema.safeParse({ customerId: null }).success).toBe(true);
    });

    it('still bounds them', () => {
      expect(updateTripSchema.safeParse({ customerId: '' }).success).toBe(false);
      expect(updateTripSchema.safeParse({ projectId: 'A'.repeat(65) }).success).toBe(false);
    });
  });
});
