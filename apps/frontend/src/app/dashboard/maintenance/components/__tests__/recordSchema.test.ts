import { afterEach, describe, expect, it, vi } from 'vitest';
import { itemsTotal, parseRecordForm, recordFormSchema } from '@/components/maintenance/schemas';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

const lastWeek = '2026-10-08';

const valid = {
  vehicleId: 'cuh1vehicle2id3x4y5z6abcd',
  planId: null,
  name: 'Oil change',
  performedAt: lastWeek,
  odometerKm: 120_000,
  engineHours: null,
  vendor: 'Garage',
  location: null,
  currency: 'EUR',
  notes: null,
  manualCost: null,
  items: [],
};

const messageFor = (overrides: Record<string, unknown>, field: string) => {
  const result = recordFormSchema.safeParse({ ...valid, ...overrides });
  return result.success
    ? undefined
    : result.error.issues.find((issue) => issue.path[0] === field)?.message;
};

describe('record form schema', () => {
  it('accepts a minimal valid row', () => {
    expect(parseRecordForm(valid)).not.toBeNull();
  });

  it('rejects negative readings and costs', () => {
    expect(messageFor({ odometerKm: -5 }, 'odometerKm')).toBe('validation.notNegative');
    expect(messageFor({ engineHours: -1 }, 'engineHours')).toBe('validation.notNegative');
    expect(messageFor({ manualCost: -0.5 }, 'manualCost')).toBe('validation.notNegative');
  });

  it('leaves an empty currency to the backend and rejects a malformed one', () => {
    expect(parseRecordForm({ ...valid, currency: '' })?.currency).toBeNull();
    expect(parseRecordForm({ ...valid, currency: null })?.currency).toBeNull();
    expect(messageFor({ currency: 'EU' }, 'currency')).toBe('maintenance.currencyInvalid');
  });

  // The form holds the reader's calendar day. Half an hour after midnight in
  // Warsaw it is still yesterday in UTC, and today must not read as the future.
  it.each([
    ['UTC', 23, 59],
    ['UTC', 0, 30],
    ['UTC', 12, 0],
    ['Europe/Warsaw', 23, 59],
    ['Europe/Warsaw', 0, 30],
    ['Europe/Warsaw', 12, 0],
  ])('takes today and rejects tomorrow at %s %i:%i', (zone, hour, minute) => {
    vi.stubEnv('TZ', zone);
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 15, hour, minute));
    expect(new Date().getTimezoneOffset()).toBe(zone === 'UTC' ? 0 : -120);
    expect(messageFor({ performedAt: '2026-10-15' }, 'performedAt')).toBeUndefined();
    expect(messageFor({ performedAt: '2026-10-16' }, 'performedAt')).toBe(
      'maintenance.dateNotFuture'
    );
  });

  it('requires the service name and every row a description', () => {
    expect(messageFor({ name: '' }, 'name')).toBe('validation.required');
    const rows = parseRecordForm({
      ...valid,
      items: [{ kind: 'PART', description: '', partNumber: null, quantity: 1, unitPrice: 9.99 }],
    });
    expect(rows).toBeNull();
    const parsed = recordFormSchema.safeParse({
      ...valid,
      items: [{ kind: 'PART', description: '', partNumber: null, quantity: 1, unitPrice: 9.99 }],
    });
    expect(!parsed.success && parsed.error.issues[0].path).toEqual(['items', 0, 'description']);
  });
});

describe('itemsTotal', () => {
  it('is null without rows, so the hand total applies', () => {
    expect(itemsTotal([])).toBeNull();
  });

  it('sums parts and labour in minor units', () => {
    expect(
      itemsTotal([
        { quantity: 2, unitPrice: 42.4 },
        { quantity: 1.5, unitPrice: 180 },
      ])
    ).toBe(354.8);
  });

  it('never drifts on decimals', () => {
    expect(itemsTotal([{ quantity: 3, unitPrice: 0.1 }])).toBe(0.3);
  });
});
