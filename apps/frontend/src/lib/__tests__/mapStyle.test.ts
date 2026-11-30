import { describe, expect, it } from 'vitest';
import {
  isDarkMapStyle,
  MAP_STYLE_URLS,
  type MapStylePreference,
  resolveMapFonts,
  resolveMapStyleUrl,
} from '../mapStyle';

/**
 * The basemaps used to come from two providers behind a build-time flag, and
 * "satellite" was wired to a vector street style while the option was labelled
 * "Aerial imagery". Neither is the kind of mistake a type catches.
 */

const PREFERENCES: MapStylePreference[] = ['auto', 'light', 'dark', 'satellite'];

function stylesOf(value: string | object): string[] {
  return JSON.stringify(value).match(/https:\/\/[^"'\s{]+/g) ?? [];
}

describe('resolveMapStyleUrl', () => {
  it('follows the theme when the preference is auto or unset', () => {
    expect(resolveMapStyleUrl('auto', 'dark')).toBe(MAP_STYLE_URLS.dark);
    expect(resolveMapStyleUrl('auto', 'light')).toBe(MAP_STYLE_URLS.light);
    expect(resolveMapStyleUrl(undefined, 'dark')).toBe(MAP_STYLE_URLS.dark);
    expect(resolveMapStyleUrl(undefined, 'light')).toBe(MAP_STYLE_URLS.light);
  });

  it('lets an explicit preference override the theme', () => {
    expect(resolveMapStyleUrl('light', 'dark')).toBe(MAP_STYLE_URLS.light);
    expect(resolveMapStyleUrl('dark', 'light')).toBe(MAP_STYLE_URLS.dark);
  });

  it('returns the same object every call, so the map is not rebuilt per render', () => {
    expect(resolveMapStyleUrl('satellite', 'light')).toBe(resolveMapStyleUrl('satellite', 'dark'));
  });

  it('serves satellite as actual imagery, not a street style', () => {
    // The whole point of the option. It used to resolve to Carto Voyager, which
    // draws roads and no photographs whatsoever.
    const style = resolveMapStyleUrl('satellite', 'light');
    expect(typeof style).not.toBe('string');
    expect(stylesOf(style).some((url) => url.includes('World_Imagery'))).toBe(true);
  });

  it('puts road labels over the imagery', () => {
    // Bare aerial tiles carry no names, so a vehicle on one can only be placed
    // by recognising a roof.
    const style = resolveMapStyleUrl('satellite', 'light');
    expect(stylesOf(style).some((url) => url.includes('World_Transportation'))).toBe(true);
  });

  it('draws every street basemap from one provider', () => {
    // Two providers meant two glyph servers and two font stacks, and the
    // fallback provider's tiles were a 256px raster canvas.
    for (const preference of PREFERENCES) {
      if (preference === 'satellite') continue;
      for (const theme of ['light', 'dark'] as const) {
        expect(resolveMapStyleUrl(preference, theme)).toMatch(
          /^https:\/\/tiles\.openfreemap\.org\/styles\//
        );
      }
    }
  });
});

describe('isDarkMapStyle', () => {
  it('reports the ground a route and its labels have to sit on', () => {
    expect(isDarkMapStyle('light', 'dark')).toBe(false);
    expect(isDarkMapStyle('dark', 'light')).toBe(true);
    expect(isDarkMapStyle('auto', 'dark')).toBe(true);
    expect(isDarkMapStyle('auto', 'light')).toBe(false);
    expect(isDarkMapStyle(undefined, 'light')).toBe(false);
  });

  it('treats satellite as dark ground', () => {
    // A photograph is dark far more often than not, so overlays need the light
    // treatment. This answered `false` while satellite was a light vector style.
    expect(isDarkMapStyle('satellite', 'light')).toBe(true);
    expect(isDarkMapStyle('satellite', 'dark')).toBe(true);
  });
});

describe('resolveMapFonts', () => {
  it('names faces the glyph server behind every style actually has', () => {
    // MapLibre draws no text at all — not a fallback, nothing — when the stack
    // names a face the glyph endpoint cannot serve.
    expect(resolveMapFonts()).toEqual(['Noto Sans Regular']);
    expect(resolveMapFonts(true)).toEqual(['Noto Sans Bold']);
  });

  it('matches the glyph endpoint the satellite style points at', () => {
    const glyphs = stylesOf(resolveMapStyleUrl('satellite', 'light')).find((url) =>
      url.includes('/fonts/')
    );
    expect(glyphs).toContain('tiles.openfreemap.org');
  });
});
