import { describe, expect, it } from 'vitest';
import { Route } from '@/routes/_authenticated/dashboard/index';
import { drillSearch, sectionsFor, unitSearch } from '../drillSearch';

describe('unitSearch', () => {
  it('picks a unit in ?vehicle= and drops the units view panel and any drill-down', () => {
    expect(
      unitSearch(
        { view: 'map', record: 'v1', tab: 'notes', section: 'trips' as const, item: 't1' },
        'v2'
      )
    ).toEqual({
      view: 'map',
      vehicle: 'v2',
      record: undefined,
      tab: undefined,
      section: undefined,
      item: undefined,
      day: undefined,
      eventType: undefined,
    });
  });

  it('letting the unit go clears it', () => {
    expect(unitSearch({ vehicle: 'v1', section: 'events' as const }, null).vehicle).toBeUndefined();
  });
});

describe('drillSearch', () => {
  it('replaces the drill-down and keeps the unit', () => {
    expect(
      drillSearch({ view: 'map', vehicle: 'v1', section: 'trips' as const, item: 't1' }, {})
    ).toEqual({
      view: 'map',
      vehicle: 'v1',
      section: undefined,
      item: undefined,
      day: undefined,
      eventType: undefined,
    });
  });

  it('round-trips the events type filter through the route search', () => {
    const validate = Route.options.validateSearch as (raw: Record<string, unknown>) => {
      section?: string;
      eventType?: string;
    };
    const written = drillSearch(
      { view: 'map', vehicle: 'v1' },
      {
        section: 'events',
        eventType: 'harsh_braking',
      }
    );
    const query = new URLSearchParams(
      Object.entries(written).filter((entry): entry is [string, string] => entry[1] !== undefined)
    ).toString();
    const read = validate(Object.fromEntries(new URLSearchParams(query)));

    expect(read).toMatchObject({ section: 'events', eventType: 'harsh_braking' });
    expect(validate({ eventType: 42 }).eventType).toBeUndefined();
  });
});

describe('sectionsFor', () => {
  it('offers no fuel on an unpowered unit', () => {
    expect(sectionsFor(true)).not.toContain('fuel');
    expect(sectionsFor(false)).toContain('fuel');
  });
});
