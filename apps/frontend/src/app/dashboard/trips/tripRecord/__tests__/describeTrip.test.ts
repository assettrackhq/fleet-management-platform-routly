import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { recordHref } from '@/components/records';
import type { TripResponse } from '@/lib/api';
import { describeDetail } from '../describeDetail';
import { describeRow } from '../describeRow';

const t = ((key: string) => key) as TFunction;

const row = {
  id: 't1',
  vehicleId: 'v1',
  vehicle: { id: 'v1', name: 'Truck', plateNumber: 'T1' },
  driverId: 'd1',
  driver: { id: 'd1', name: 'Anna' },
  startTime: '2026-10-07T06:00:00.000Z',
  endTime: '2026-10-07T08:00:00.000Z',
  distance: 120,
  duration: 7200,
  tripType: 'BUSINESS',
} as TripResponse;

/**
 * A logbook row as a record-shell descriptor: Home fields now, Timeline and
 * Notes tabs beside it. The Map tab arrives with the replay issue.
 */
describe('trip record descriptor', () => {
  it('links the full page carrying the tab and the list', () => {
    expect(recordHref('trip', 't1', { list: 'trips~abc' })).toBe(
      '/dashboard/trips/t1?list=trips~abc'
    );
    expect(recordHref('trip', 't1', { tab: 'notes', list: 'trips~abc' })).toBe(
      '/dashboard/trips/t1?tab=notes&list=trips~abc'
    );
    // Home is the panel's own tab; the full page opens on its default for it.
    expect(recordHref('trip', 't1', { tab: 'home' })).toBe('/dashboard/trips/t1');
  });

  it('describes a row with home fields and two tabs', () => {
    const descriptor = describeRow(t, row, 'trips~abc');

    expect(descriptor.title).toBe('Truck');
    expect(descriptor.record).toEqual({ type: 'trip', id: 't1', list: 'trips~abc' });
    expect(descriptor.tabs?.map((tab) => tab.id)).toEqual(['timeline', 'notes']);
    const driver = descriptor.sections[0].fields.find((field) => field.label === 'common.driver');
    // A chip that opens the driver, not their name as plain text.
    expect(driver?.value).toMatchObject({ props: { type: 'driver', id: 'd1', label: 'Anna' } });
  });

  it('adapts the detail endpoint into the same shape', () => {
    const descriptor = describeDetail(
      t,
      { ...row, expenses: [], track: [], totalExpenses: 0 } as never,
      'trips~abc'
    );

    expect(descriptor.title).toBe('Truck');
    expect(descriptor.record).toEqual({ type: 'trip', id: 't1', list: 'trips~abc' });
    expect(descriptor.tabs?.map((tab) => tab.id)).toEqual(['timeline', 'notes']);
  });
});
