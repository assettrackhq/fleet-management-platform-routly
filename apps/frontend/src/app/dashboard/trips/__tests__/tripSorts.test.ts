import type { TFunction } from 'i18next';
import { describe, expect, it } from 'vitest';
import { Route } from '@/routes/_authenticated/dashboard/trips/index';
import { buildTripColumns } from '../components/tripColumns';

const t = ((key: string) => key) as unknown as TFunction;

/** Every key a click on a column header writes into `?sort=`. */
function sortableKeys(): string[] {
  const columns = buildTripColumns(t, {
    listKey: 'trips',
    onTypeChange: () => {},
    selectedIds: new Set(),
    onToggleSelect: () => {},
    onToggleSelectPage: () => {},
    pageIds: [],
    withDate: false,
  });
  return columns.filter((column) => column.sortable).map((column) => column.key);
}

describe('the trips route sort', () => {
  const validate = Route.options.validateSearch as (raw: Record<string, unknown>) => {
    sort?: string;
  };

  it('keeps every key the table offers as sortable', () => {
    const keys = sortableKeys();
    expect(keys).toEqual(expect.arrayContaining(['startTime', 'distance']));
    for (const key of keys) {
      expect(validate({ sort: key, dir: 'desc' }).sort, key).toBe(key);
    }
  });

  it('drops a key the server does not sort by', () => {
    for (const key of ['score', 'vehicle', 'driver', 'tripType', 'from', 'to', 'fuelUsed']) {
      expect(validate({ sort: key }).sort, key).toBeUndefined();
    }
  });
});
