import type { StyleSpecification } from '@maplibre/maplibre-react-native';
import { BASEMAP_PAINT_DARK, BASEMAP_PAINT_LIGHT, type MapPaint } from '@routly/shared';

/**
 * The basemap, repainted in the app's own greys.
 *
 * OpenFreeMap's Positron and Dark — the pair the web app draws since it moved
 * to the FleetSight look, so a vehicle watched on a laptop and then on a phone
 * sits on the same map. Neutral by design: no hue of its own except water and
 * parks, so the fleet drawn on top is the only colour that speaks. Neither
 * style needs a key.
 *
 * The stock styles are the right shape but not quite the right weight. Dark
 * paints its ground at rgb(12,12,12) with roads a few steps above it, darker
 * than the sheet that rides over it and with the street network all but gone;
 * Positron leaves water the same grey as land. The overrides below lift the
 * dark ground to just above the card, give roads a clear ladder by class, tint
 * water and parks, and make every label readable at a glance.
 *
 * They are the web's values — `@routly/shared`, applied the same way: per layer,
 * so an id OpenFreeMap later renames is skipped rather than failing, and each
 * layer keeps its own widths and zooms. The web repaints a live map on
 * `style.load`; MapLibre Native takes the style as JSON instead, so here the
 * document is patched before the map ever sees it, and there is no flash of
 * the stock colours.
 */

const OPENFREEMAP = 'https://tiles.openfreemap.org/styles';

export const BASEMAP_URLS = {
  light: `${OPENFREEMAP}/positron`,
  dark: `${OPENFREEMAP}/dark`,
} as const;

/** What the map's box is filled with while the style is on its way. */
export const BASEMAP_GROUND = { light: '#f4f4f3', dark: '#1d1d1f' } as const;

const DARK: MapPaint = BASEMAP_PAINT_DARK;

const LIGHT: MapPaint = BASEMAP_PAINT_LIGHT;

/**
 * The style with the palette written into it. A new document — the one passed
 * in is the cached download and is shared by every map on screen.
 */
export function tuneStyle(style: StyleSpecification, isDark: boolean): StyleSpecification {
  const palette = isDark ? DARK : LIGHT;
  return {
    ...style,
    layers: style.layers.map((layer) => {
      const override = palette[layer.id];
      if (!override) return layer;
      const paint = { ...('paint' in layer ? layer.paint : undefined), ...override };
      return { ...layer, paint } as typeof layer;
    }),
  };
}
