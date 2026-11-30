import type { StyleSpecification } from 'maplibre-gl';

export type MapStylePreference = 'auto' | 'dark' | 'light' | 'satellite';
export type ResolvedTheme = 'light' | 'dark';

/**
 * The basemaps, from one provider for every build.
 *
 * Two families (Carto's vector styles for production, Esri's raster "Canvas"
 * services for the public demo) would mean two glyph servers, two font stacks
 * and a build-time branch through all of it. The demo cannot use Carto:
 * `cartocdn.com` sits on the common ad-blocker lists and a blocked basemap
 * leaves the demo showing a black rectangle.
 *
 * OpenFreeMap answers both halves. It is vector, it needs no API key, it is not
 * on the blocklists, and its glyph endpoint is the one a raster style would
 * have to borrow, because a raster style ships no fonts.
 *
 * Vector also avoids what a raster fallback cannot fix. Esri's Canvas tiles are
 * 256px, so on a 2x display every one of them is drawn at twice its size; and
 * "Light Gray Canvas" is a backdrop meant to sit *under* thematic data, with a
 * measured luminance range of 31 of 255 over central Warsaw at zoom 14. It reads
 * as a blurry sheet of paper rather than as a map.
 */
const OPENFREEMAP_STYLES = 'https://tiles.openfreemap.org/styles';

/**
 * Satellite is the one case where raster is the right answer: imagery is
 * photographs, and there is no vector form of it. Esri's World Imagery needs no
 * key and lives on `arcgisonline.com`, which the blocklists leave alone.
 *
 * The reference layer on top is what makes imagery usable — bare aerial tiles
 * have no road names, so finding a vehicle on one means recognising a roof.
 * It is Esri's World Transportation, which draws the road network and its
 * labels; their World Boundaries and Places was tried first and is empty at the
 * zooms a fleet is watched at, where the nearest named place is the city you
 * are already standing in.
 *
 * A module-level constant, not a fresh object per call: `resolveMapStyleUrl`
 * feeds the `style` dependency that decides whether the map is torn down and
 * rebuilt, and a new object every render would rebuild it every render.
 */
const SATELLITE: StyleSpecification = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {
    imagery: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
      attribution: 'Imagery © Esri',
    },
    roads: {
      type: 'raster',
      tiles: [
        'https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}',
      ],
      tileSize: 256,
      maxzoom: 19,
    },
  },
  layers: [
    { id: 'imagery', type: 'raster', source: 'imagery' },
    { id: 'roads', type: 'raster', source: 'roads' },
  ],
};

export const MAP_STYLE_URLS = {
  /**
   * Positron and Dark — the same pair FleetSight draws from Carto, served by
   * OpenFreeMap. Neutral by design, so the map reads as part of the grey
   * interface around it; `components/map/basemapPalette.ts` repaints both in
   * the app's greys and puts back the contrast the stock Dark lacks.
   */
  light: `${OPENFREEMAP_STYLES}/positron`,
  dark: `${OPENFREEMAP_STYLES}/dark`,
  satellite: SATELLITE,
} as const;

export function resolveMapStyleUrl(
  preference: MapStylePreference | undefined,
  resolvedTheme: ResolvedTheme
): string | StyleSpecification {
  if (preference && preference !== 'auto' && MAP_STYLE_URLS[preference]) {
    return MAP_STYLE_URLS[preference];
  }
  return resolvedTheme === 'dark' ? MAP_STYLE_URLS.dark : MAP_STYLE_URLS.light;
}

/**
 * Whether what is drawn over the map needs the treatment for a dark ground.
 *
 * Anything painted on top has to know: a trip route in a fixed grey
 * (#6b7280) on every style is grey on grey on the dark basemap — the
 * path of the trip is invisible, leaving a start pin, an end pin and nothing
 * between them.
 *
 * Satellite counts as dark: the ground under a label is a photograph — dark far
 * more often than not — and white-on-halo is the legible pair.
 */
export function isDarkMapStyle(
  preference: MapStylePreference | undefined,
  resolvedTheme: ResolvedTheme
): boolean {
  if (preference === 'light') return false;
  if (preference === 'dark' || preference === 'satellite') return true;
  return resolvedTheme === 'dark';
}

/**
 * The font stack that goes with whatever `resolveMapStyleUrl` returned. Ask for
 * a face the active glyph server does not have and MapLibre draws no text at
 * all — not a fallback, nothing — so the two are resolved in one place.
 *
 * Every style above is served by OpenFreeMap, or points at its glyph endpoint,
 * so there is one stack rather than one per provider.
 */
const FONTS = ['Noto Sans Regular'];
const FONTS_BOLD = ['Noto Sans Bold'];

export function resolveMapFonts(bold = false): string[] {
  return bold ? FONTS_BOLD : FONTS;
}
