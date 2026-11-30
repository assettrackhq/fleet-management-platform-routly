import { describe, expect, it } from 'vitest';
import { en } from '@/i18n/locales/en';
import { EVENT_TYPE_KEYS } from '@/types';
import { ALL_FILTERS, FAMILIES, FEED_EVENT_TYPES, TRIPS } from './families';

describe('timeline families', () => {
  it('covers every event type the backend emits', () => {
    const known = Object.keys(EVENT_TYPE_KEYS);
    const missing = known.filter(
      (type) => type !== 'TRIP_START' && type !== 'TRIP_END' && !FEED_EVENT_TYPES.includes(type)
    );
    expect(missing).toEqual([]);
  });

  it('keeps the two trip events off the feed, because trips stand in for them', () => {
    expect(FEED_EVENT_TYPES).not.toContain('TRIP_START');
    expect(FEED_EVENT_TYPES).not.toContain('TRIP_END');
    expect(ALL_FILTERS).toContain(TRIPS);
  });

  it('names each type once', () => {
    expect(new Set(ALL_FILTERS).size).toBe(ALL_FILTERS.length);
  });

  it('names every family in the locale table', () => {
    for (const family of FAMILIES) {
      expect(family.labelKey).toBe(`timeline.families.${family.id}`);
      expect(en.timeline.families, family.id).toHaveProperty(family.id);
    }
  });
});
