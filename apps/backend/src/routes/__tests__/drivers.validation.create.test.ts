import { CreateDriverSchema as createDriverSchema } from '@routly/shared';
import { describe, expect, it } from 'vitest';

/**
 * The real schemas, imported. These were retyped here as "copied for testing",
 * and a test of a copy passes whatever the route does.
 */

describe('Driver Validation Schemas', () => {
  describe('Create Driver Schema', () => {
    it('accepts minimal valid driver', () => {
      const result = createDriverSchema.safeParse({
        name: 'John Doe',
      });
      expect(result.success).toBe(true);
    });

    it('accepts full valid driver', () => {
      const result = createDriverSchema.safeParse({
        name: 'John Doe',
        phone: '+1234567890',
        email: 'john@example.com',
        licenseNumber: 'DL-123456',
        licenseExpiry: '2025-12-31',
      });
      expect(result.success).toBe(true);
    });

    it('rejects empty name', () => {
      const result = createDriverSchema.safeParse({
        name: '',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toBe('Name is required');
      }
    });

    it('rejects name over 100 chars', () => {
      const result = createDriverSchema.safeParse({
        name: 'A'.repeat(101),
      });
      expect(result.success).toBe(false);
    });

    it('rejects invalid email', () => {
      const result = createDriverSchema.safeParse({
        name: 'John',
        email: 'not-an-email',
      });
      expect(result.success).toBe(false);
    });

    it('accepts empty email string', () => {
      const result = createDriverSchema.safeParse({
        name: 'John',
        email: '',
      });
      expect(result.success).toBe(true);
    });

    it('accepts null email', () => {
      const result = createDriverSchema.safeParse({
        name: 'John',
        email: null,
      });
      expect(result.success).toBe(true);
    });

    it('rejects phone over 20 chars', () => {
      const result = createDriverSchema.safeParse({
        name: 'John',
        phone: '123456789012345678901',
      });
      expect(result.success).toBe(false);
    });

    it('rejects license number over 50 chars', () => {
      const result = createDriverSchema.safeParse({
        name: 'John',
        licenseNumber: 'A'.repeat(51),
      });
      expect(result.success).toBe(false);
    });

    it('coerces license expiry string to date', () => {
      const result = createDriverSchema.safeParse({
        name: 'John',
        licenseExpiry: '2025-06-15',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.licenseExpiry).toBeInstanceOf(Date);
      }
    });

    it('rejects invalid date for license expiry', () => {
      const result = createDriverSchema.safeParse({
        name: 'John',
        licenseExpiry: 'not-a-date',
      });
      expect(result.success).toBe(false);
    });
  });
});
