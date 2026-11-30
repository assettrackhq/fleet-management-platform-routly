import { ExpenseType } from '@prisma/client';
import { describe, expect, it } from 'vitest';
import { createExpenseSchema } from '../trips/expenses.js';
import { overrideTripDriverSchema } from '../trips/schemas.js';

/**
 * The real schemas, imported.
 *
 * These were retyped here, "copied from trips routes for testing", and the copy
 * had already drifted: the live `tripsQuerySchema` is built from
 * `createPaginationSchema` and carries `vehicleIds` and `tripTypes`, neither of
 * which the copy knew about. A test of a copy passes whatever the route does.
 */

describe('Trip Validation Schemas', () => {
  describe('Create Expense Schema', () => {
    it('accepts valid expense', () => {
      const result = createExpenseSchema.safeParse({
        type: 'TOLL',
        amount: 25.5,
      });
      expect(result.success).toBe(true);
    });

    it('uses default currency USD', () => {
      const result = createExpenseSchema.parse({ type: 'PARKING', amount: 10 });
      expect(result.currency).toBe('USD');
    });

    it('accepts all expense types', () => {
      for (const type of Object.values(ExpenseType)) {
        const result = createExpenseSchema.safeParse({ type, amount: 10 });
        expect(result.success).toBe(true);
      }
    });

    it('rejects zero amount', () => {
      const result = createExpenseSchema.safeParse({ type: 'TOLL', amount: 0 });
      expect(result.success).toBe(false);
    });

    it('rejects negative amount', () => {
      const result = createExpenseSchema.safeParse({ type: 'TOLL', amount: -10 });
      expect(result.success).toBe(false);
    });

    it('rejects invalid currency length', () => {
      const result = createExpenseSchema.safeParse({
        type: 'TOLL',
        amount: 10,
        currency: 'US',
      });
      expect(result.success).toBe(false);
    });

    it('rejects description over 500 chars', () => {
      const result = createExpenseSchema.safeParse({
        type: 'TOLL',
        amount: 10,
        description: 'A'.repeat(501),
      });
      expect(result.success).toBe(false);
    });

    it('accepts valid receiptUrl', () => {
      const result = createExpenseSchema.safeParse({
        type: 'FUEL',
        amount: 50,
        receiptUrl: 'https://receipts.example.com/receipt123.pdf',
      });
      expect(result.success).toBe(true);
    });

    it('rejects invalid receiptUrl', () => {
      const result = createExpenseSchema.safeParse({
        type: 'FUEL',
        amount: 50,
        receiptUrl: 'not-a-url',
      });
      expect(result.success).toBe(false);
    });
  });

  describe('Override Trip Driver Schema', () => {
    it('accepts a UUIDv7 driverId', () => {
      const result = overrideTripDriverSchema.safeParse({
        driverId: '019a8ca0-1234-7000-8000-000000000001',
      });
      expect(result.success).toBe(true);
    });

    it('accepts null driverId (unassign)', () => {
      const result = overrideTripDriverSchema.safeParse({
        driverId: null,
      });
      expect(result.success).toBe(true);
    });

    it('rejects invalid driverId format', () => {
      const result = overrideTripDriverSchema.safeParse({
        driverId: 'not-a-uuid',
      });
      expect(result.success).toBe(false);
    });

    it('rejects empty string driverId', () => {
      const result = overrideTripDriverSchema.safeParse({
        driverId: '',
      });
      expect(result.success).toBe(false);
    });

    it('rejects the old CUID format for driverId', () => {
      const result = overrideTripDriverSchema.safeParse({
        driverId: 'clh1234567890abcdefghijkl',
      });
      expect(result.success).toBe(false);
    });
  });
});
