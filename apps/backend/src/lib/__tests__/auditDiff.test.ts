import { describe, expect, it } from 'vitest';
import { diffSentFields } from '../logger/audit.js';

/**
 * Field-level diffs for audit rows: only what the caller sent, only what
 * actually changed. A resubmitted form is not history, and a Decimal rate
 * is not a different rate for being stored with more places.
 */
describe('diffSentFields', () => {
  it('diffs only the keys the caller sent', () => {
    const diff = diffSentFields<Record<string, unknown>>(
      { tripType: 'UNCLASSIFIED', tripCategory: 'old', tags: ['a'] },
      { tripType: 'BUSINESS' }
    );

    expect(diff).toEqual({
      before: { tripType: 'UNCLASSIFIED' },
      after: { tripType: 'BUSINESS' },
    });
  });

  it('returns undefined when nothing changed', () => {
    expect(
      diffSentFields<Record<string, unknown>>({ tripType: 'BUSINESS' }, { tripType: 'BUSINESS' })
    ).toBeUndefined();
    expect(diffSentFields<Record<string, unknown>>({ a: 1 }, {})).toBeUndefined();
  });

  it('treats null and cleared values as changes', () => {
    expect(
      diffSentFields<Record<string, unknown>>({ tripCategory: 'visit' }, { tripCategory: null })
    ).toEqual({
      before: { tripCategory: 'visit' },
      after: { tripCategory: null },
    });
  });

  it('compares Decimals numerically, not textually', () => {
    const decimal = { toJSON: () => '12.5000' };
    expect(
      diffSentFields<Record<string, unknown>>({ mileageRate: decimal }, { mileageRate: 12.5 })
    ).toBeUndefined();
    expect(
      diffSentFields<Record<string, unknown>>({ mileageRate: decimal }, { mileageRate: 12.6 })
    ).toEqual({
      before: { mileageRate: decimal },
      after: { mileageRate: 12.6 },
    });
  });

  it('compares two strings as strings, however numeric they look', () => {
    // `customerId` and `projectId` are opaque references into the operator's
    // own invoicing system, and `ACME-0042` is as valid as `0042`. Comparing
    // them as numbers made `0042` and `42` the same reference, so the edit
    // landed in the row and never reached the timeline.
    expect(
      diffSentFields<Record<string, unknown>>({ customerId: '42' }, { customerId: '0042' })
    ).toEqual({
      before: { customerId: '42' },
      after: { customerId: '0042' },
    });
    expect(
      diffSentFields<Record<string, unknown>>({ tripCategory: '1' }, { tripCategory: '1.0' })
    ).toEqual({
      before: { tripCategory: '1' },
      after: { tripCategory: '1.0' },
    });
  });

  it('compares arrays by value', () => {
    expect(diffSentFields<Record<string, unknown>>({ tags: ['a'] }, { tags: ['a', 'b'] })).toEqual({
      before: { tags: ['a'] },
      after: { tags: ['a', 'b'] },
    });
  });
});
