import { BASEMAP_PAINT_DARK, BASEMAP_PAINT_LIGHT } from '@routly/shared';
import type * as maplibregl from 'maplibre-gl';
import { MAP_STYLE_URLS } from '@/lib/mapStyle';

/**
 * The basemap repainted in the app's own greys, the way FleetSight's map sits
 * in its cards: no hue of its own except water and parks, so the fleet drawn on
 * top is the only colour that speaks.
 *
 * OpenFreeMap's Positron and Dark are the right shape for that but not quite
 * the right weight. Dark paints its ground at rgb(12,12,12) with roads a few
 * steps above it, darker than the card it sits in and with the street network
 * all but gone; Positron leaves water the same grey as land. These overrides
 * lift the dark ground to just above the card, give roads a clear ladder by
 * class, tint water and parks, and make every label readable at a glance.
 *
 * Applied per layer on `style.load`, so an id OpenFreeMap later renames is
 * skipped rather than throwing, and the style keeps its own widths and zooms.
 */

type Paint = Partial<Record<keyof maplibregl.AllPaintProperties, string | number>>;

// The repaint itself lives in `@routly/shared` — the phone patches the same
// values into its style document, so the two maps cannot drift a shade apart.
const DARK: Record<string, Paint> = BASEMAP_PAINT_DARK;

const LIGHT: Record<string, Paint> = BASEMAP_PAINT_LIGHT;

/** Repaints the OpenFreeMap basemap in the app's palette; other styles pass through. */
export function tuneBasemap(map: maplibregl.Map, style: unknown) {
  const palette =
    style === MAP_STYLE_URLS.dark ? DARK : style === MAP_STYLE_URLS.light ? LIGHT : null;
  if (!palette) return;
  for (const [layer, paint] of Object.entries(palette)) {
    if (!map.getLayer(layer)) continue;
    for (const [property, value] of Object.entries(paint)) {
      map.setPaintProperty(layer, property as keyof maplibregl.AllPaintProperties, value);
    }
  }
}
