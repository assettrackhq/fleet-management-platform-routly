import { describe, expect, it } from 'vitest';
import {
  type StateCatalogEntry,
  stateFilterOf,
  stateForLegacyStatus,
  stateSlugs,
} from '@/lib/liveStates';
import { stateOptions } from '../../stateOptions';

describe('old ?status= links', () => {
  it('filter by the state each status became', () => {
    expect(stateForLegacyStatus('moving')).toBe('moving');
    expect(stateForLegacyStatus('idle')).toBe('idling');
    expect(stateForLegacyStatus('stopped')).toBe('parked');
    expect(stateForLegacyStatus('offline')).toBe('offline');
    expect(stateForLegacyStatus('all')).toBeUndefined();
  });

  it('apply only when the link names no state', () => {
    expect(stateFilterOf('all', 'idle')).toEqual(['idling']);
    expect(stateFilterOf('door-open', 'idle')).toEqual(['door-open']);
    expect(stateFilterOf('all', 'all')).toEqual([]);
  });
});

describe('?state= in a link', () => {
  it('reads one slug, a comma list and a repeated key alike', () => {
    expect(stateSlugs('parked')).toEqual(['parked']);
    expect(stateSlugs('parked,door-open')).toEqual(['parked', 'door-open']);
    expect(stateSlugs(['parked', 'door-open'])).toEqual(['parked', 'door-open']);
  });

  it('drops "all", blanks and repeats, and anything that is not text', () => {
    expect(stateSlugs('all')).toEqual([]);
    expect(stateSlugs(undefined)).toEqual([]);
    expect(stateSlugs(['moving', 'moving,', 3])).toEqual(['moving']);
  });
});

describe('state filter options', () => {
  const catalog: StateCatalogEntry[] = [
    {
      slug: 'door-open',
      name: 'Door open',
      color: 'event-orange',
      icon: null,
      priority: 40,
      showOnMap: true,
      showInUnitList: true,
    },
  ];

  it('list the configured states with their colours', () => {
    expect(stateOptions(catalog, [])).toEqual([
      { value: 'door-open', label: 'Door open', color: 'event-orange' },
    ]);
  });

  it('keep a selected slug the catalog does not name, rather than dropping it', () => {
    expect(stateOptions(catalog, ['parked', 'door-open']).map((option) => option.value)).toEqual([
      'door-open',
      'parked',
    ]);
  });
});
