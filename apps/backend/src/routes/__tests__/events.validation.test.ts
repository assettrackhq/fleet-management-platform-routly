import { describe, expect, it } from 'vitest';
import { eventQuerySchema, summaryQuerySchema } from '../events/schemas.js';

/**
 * The real schemas, imported. These were retyped here as "copied for testing",
 * and a test of a copy passes whatever the route does.
 */

describe('Events query validation', () => {
  it('accepts valid date range', () => {
    const result = eventQuerySchema.safeParse({
      from: '2024-01-01T00:00:00Z',
      to: '2024-01-02T00:00:00Z',
    });
    expect(result.success).toBe(true);
  });

  it('rejects invalid from date', () => {
    const result = eventQuerySchema.safeParse({ from: 'not-a-date' });
    expect(result.success).toBe(false);
  });

  it('rejects reversed range', () => {
    const result = eventQuerySchema.safeParse({
      from: '2024-01-02T00:00:00Z',
      to: '2024-01-01T00:00:00Z',
    });
    expect(result.success).toBe(false);
  });
});

describe('Events summary validation', () => {
  it('accepts valid date', () => {
    const result = summaryQuerySchema.safeParse({ date: '2024-01-01' });
    expect(result.success).toBe(true);
  });

  it('rejects invalid date', () => {
    const result = summaryQuerySchema.safeParse({ date: 'invalid-date' });
    expect(result.success).toBe(false);
  });

  it('rejects reversed range', () => {
    const result = summaryQuerySchema.safeParse({
      from: '2024-01-02T00:00:00Z',
      to: '2024-01-01T00:00:00Z',
    });
    expect(result.success).toBe(false);
  });
});
