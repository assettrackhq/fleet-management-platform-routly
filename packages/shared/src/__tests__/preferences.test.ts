import { describe, expect, it } from 'vitest';
import { UpdateUserPreferencesSchema, UserPreferencesSchema } from '../types/users.js';

/**
 * The map style a user can choose, and the one they can choose back.
 *
 * The switcher offers Auto — "follows the app theme" — and the column defaults
 * to it, but the update schema listed only dark, light and satellite. Picking
 * either explicit style was therefore a one-way door: the API answered 400 to
 * every attempt to return to Auto, and a light app kept a dark map with no way
 * back through the interface.
 */

describe('map style preference', () => {
  it('accepts every style the switcher offers', () => {
    for (const mapStyle of ['auto', 'light', 'dark', 'satellite']) {
      expect(UpdateUserPreferencesSchema.safeParse({ mapStyle }).success).toBe(true);
    }
  });

  it('still refuses a style that does not exist', () => {
    expect(UpdateUserPreferencesSchema.safeParse({ mapStyle: 'terrain' }).success).toBe(false);
  });

  it('defaults to following the app theme, as the column does', () => {
    expect(UserPreferencesSchema.shape.mapStyle.parse(undefined)).toBe('auto');
  });
});
