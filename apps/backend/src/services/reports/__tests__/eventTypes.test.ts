import { describe, expect, it } from 'vitest';
import { mapSlugToEventTypes } from '../eventTypes.js';

/**
 * Saved configs from the old web builder carry the picker's kebab slugs
 * verbatim; a scheduled run replays them as stored, so the server has to read
 * them the way the builder does today.
 */
describe('event-type picks to database codes', () => {
  it('reads the picker’s kebab slugs as database codes', () => {
    expect(mapSlugToEventTypes('harsh-braking')).toEqual(['HARSH_BRAKING']);
    expect(mapSlugToEventTypes('fuel-fill')).toEqual(['FUEL_FILL']);
    expect(mapSlugToEventTypes('trip-end')).toEqual(['TRIP_END']);
    expect(mapSlugToEventTypes('speeding-start')).toEqual(['SPEEDING_START']);
  });

  it('folds a bare duration base to its completed event', () => {
    expect(mapSlugToEventTypes('trip')).toEqual(['TRIP_END']);
    expect(mapSlugToEventTypes('Speeding')).toEqual(['SPEEDING_END']);
    expect(mapSlugToEventTypes('idling')).toEqual(['IDLE_END']);
  });

  it('leaves database codes and snake slugs as they are, spaces included', () => {
    expect(mapSlugToEventTypes('TRIP_END')).toEqual(['TRIP_END']);
    expect(mapSlugToEventTypes('harsh_braking')).toEqual(['HARSH_BRAKING']);
    expect(mapSlugToEventTypes(' harsh braking ')).toEqual(['HARSH_BRAKING']);
  });
});
