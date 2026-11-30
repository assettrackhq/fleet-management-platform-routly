import { describe, expect, it } from 'vitest';
import { fromSearch, toSearch } from '../../journalSearch';
import { journalRecordRef } from '../journalFormat';
import { INITIAL_VIEW, NO_FILTERS, toJournalQuery } from '../journalState';

describe('toJournalQuery', () => {
  it('lets the screen scope win over a filter of the same name', () => {
    const query = toJournalQuery(
      { vehicleId: 'veh_scope', types: ['geofence-visit'] },
      { ...INITIAL_VIEW, filters: { ...NO_FILTERS, types: ['idle'], active: true } }
    );
    expect(query.types).toEqual(['geofence-visit']);
    expect(query.vehicleId).toBe('veh_scope');
    expect(query.active).toBe(true);
  });

  it('sends a day range as the whole of both days and leaves unset filters out', () => {
    const query = toJournalQuery(
      {},
      { ...INITIAL_VIEW, filters: { ...NO_FILTERS, from: '2026-10-01', to: '2026-10-02' } }
    );
    expect(new Date(query.from as string).getHours()).toBe(0);
    expect(new Date(query.to as string).getHours()).toBe(23);
    expect(query).not.toHaveProperty('severity');
    expect(query).not.toHaveProperty('active');
    expect(query).not.toHaveProperty('sort');
    expect(query).not.toHaveProperty('page');
  });
});

describe('journal search', () => {
  it('round-trips a view through the URL and keeps a plain table plain', () => {
    expect(toSearch(INITIAL_VIEW)).toEqual(
      Object.fromEntries(Object.keys(toSearch(INITIAL_VIEW)).map((key) => [key, undefined]))
    );

    const view = {
      filters: { ...NO_FILTERS, types: ['parking', 'idle'], sources: ['alert' as const] },
      record: 'activity:act_1',
      tab: 'map',
    };
    expect(fromSearch(toSearch(view))).toEqual(view);
  });

  it('drops a source the API does not know', () => {
    expect(fromSearch({ sources: 'alert,bogus' }).filters.sources).toEqual(['alert']);
  });
});

describe('journalRecordRef', () => {
  it('opens an alert on the event that raised it, and nowhere without one', () => {
    expect(journalRecordRef({ source: 'alert', id: 'a1', eventId: 'e1' })).toEqual({
      type: 'event',
      id: 'e1',
    });
    expect(journalRecordRef({ source: 'alert', id: 'a1', eventId: null })).toBeNull();
    expect(journalRecordRef({ source: 'activity', id: 'x', eventId: null })).toEqual({
      type: 'activity',
      id: 'x',
    });
  });
});
