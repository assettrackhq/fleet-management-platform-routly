import { describe, expect, it } from 'vitest';
import { type RecordSearch, recordSearch } from '../recordSearch';

/** The dashboard's own params, of which the panel owns three. */
type Search = RecordSearch & { view?: string };

const from = (previous: Search) => previous;

describe('recordSearch', () => {
  it('opens a record and keeps the tab while moving to the next', () => {
    expect(recordSearch(from({ view: 'units' }), 'v1')).toEqual({ view: 'units', record: 'v1' });
    expect(recordSearch(from({ record: 'v1', tab: 'notes' }), 'v2')).toEqual({
      record: 'v2',
      tab: 'notes',
    });
  });

  it('closing takes the tab with it', () => {
    expect(recordSearch(from({ record: 'v1', tab: 'notes', view: 'units' }), null)).toEqual({
      view: 'units',
      record: undefined,
      tab: undefined,
    });
  });

  it('drops the map link the reader has moved off', () => {
    // A vehicle page sends the reader here as `?view=map&vehicle=v-a`, which
    // seeds the selection. Keeping it past the next pick means a reload
    // highlights v-a while the panel is open on v-b.
    expect(recordSearch(from({ vehicle: 'v-a' }), 'v-b')).toEqual({
      record: 'v-b',
      vehicle: undefined,
    });
    expect(recordSearch(from({ vehicle: 'v-a', record: 'v-a' }), null)).toEqual({
      record: undefined,
      tab: undefined,
      vehicle: undefined,
    });
  });
});
