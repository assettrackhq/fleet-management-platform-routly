import { VehicleStatusColors } from './telemetry.js';

/**
 * The map's colours, in one place.
 *
 * The basemap repaint lived in two files — `basemapPalette.ts` on the web,
 * `basemap.ts` on the phone — written out layer for layer in both, so a
 * vehicle watched on a laptop and then on a phone sat on two maps that could
 * drift a shade at a time. The paint is data, identical for both renderers,
 * and it lives here now: the web applies it per layer on `style.load`, the
 * phone patches the style document before the map ever sees it. Only the
 * application differs, and that stays beside each map.
 *
 * The route and eco colours are status colours, not their own hues: a trip
 * travelled is the moving green, its start and end are the moving green and
 * the offline red, and an eco band is the status it reads as. Naming the
 * status rather than the hex is what keeps the map agreeing with the legends.
 */

export type MapPaint = Record<string, Record<string, string | number>>;

export const BASEMAP_PAINT_DARK: MapPaint = {
  background: { 'background-color': '#1d1d1f' },
  water: { 'fill-color': '#141a22' },
  waterway: { 'line-color': '#1b2430' },
  landuse_park: { 'fill-color': '#1f2621' },
  landcover_wood: { 'fill-color': '#1f2621' },
  landuse_residential: { 'fill-color': '#222224', 'fill-opacity': 0.6 },
  building: { 'fill-color': '#262628', 'fill-outline-color': '#2e2e31' },
  highway_path: { 'line-color': '#2e2e31' },
  highway_minor: { 'line-color': '#323235', 'line-opacity': 1 },
  highway_major_casing: { 'line-color': '#26262a' },
  highway_major_inner: { 'line-color': '#434347' },
  highway_major_subtle: { 'line-color': '#3a3a3e' },
  highway_motorway_casing: { 'line-color': '#2a2a2e' },
  highway_motorway_inner: { 'line-color': '#55555a' },
  highway_motorway_subtle: { 'line-color': '#45454a' },
  railway: { 'line-color': '#333336' },
  railway_minor: { 'line-color': '#333336' },
  railway_transit: { 'line-color': '#333336' },
  boundary_state: { 'line-color': '#3d3d40' },
  'boundary_country_z0-4': { 'line-color': '#58585c' },
  'boundary_country_z5-': { 'line-color': '#58585c' },
  water_name: { 'text-color': '#5f7894', 'text-halo-color': '#141a22' },
  highway_name_other: { 'text-color': '#8c8c90', 'text-halo-color': '#1d1d1f' },
  highway_name_motorway: { 'text-color': '#9a9a9e' },
  place_other: { 'text-color': '#8c8c90', 'text-halo-color': '#1d1d1f' },
  place_suburb: { 'text-color': '#8c8c90', 'text-halo-color': '#1d1d1f' },
  place_village: { 'text-color': '#a8a8ac', 'text-halo-color': '#1d1d1f' },
  place_town: { 'text-color': '#bdbdc1', 'text-halo-color': '#1d1d1f' },
  place_city: { 'text-color': '#d6d6da', 'text-halo-color': '#1d1d1f' },
  place_city_large: { 'text-color': '#e6e6ea', 'text-halo-color': '#1d1d1f' },
  place_state: { 'text-color': '#7c7c80', 'text-halo-color': '#1d1d1f' },
  place_country_other: { 'text-color': '#9a9a9e', 'text-halo-color': '#1d1d1f' },
  place_country_minor: { 'text-color': '#9a9a9e', 'text-halo-color': '#1d1d1f' },
  place_country_major: { 'text-color': '#9a9a9e', 'text-halo-color': '#1d1d1f' },
};

export const BASEMAP_PAINT_LIGHT: MapPaint = {
  background: { 'background-color': '#f4f4f3' },
  water: { 'fill-color': '#cddae4' },
  waterway: { 'line-color': '#bccbd8' },
  park: { 'fill-color': '#e2eae0' },
  landcover_wood: { 'fill-color': '#e2eae0' },
  landuse_residential: { 'fill-color': '#ececea' },
  building: { 'fill-color': '#e6e6e3', 'fill-outline-color': '#d8d8d5' },
  highway_minor: { 'line-color': '#e0e0de', 'line-opacity': 1 },
  highway_major_casing: { 'line-color': '#cfcfcc' },
  highway_major_inner: { 'line-color': '#ffffff' },
  highway_motorway_casing: { 'line-color': '#c4c4c1' },
  highway_motorway_inner: { 'line-color': '#ffffff' },
  highway_motorway_bridge_casing: { 'line-color': '#c4c4c1' },
  highway_motorway_bridge_inner: { 'line-color': '#ffffff' },
  water_name_point_label: { 'text-color': '#56708a' },
  water_name_line_label: { 'text-color': '#56708a' },
  'highway-name-minor': { 'text-color': '#6b6b6b' },
  'highway-name-major': { 'text-color': '#5a5a5a' },
  label_other: { 'text-color': '#5c5c5c' },
  label_village: { 'text-color': '#3d3d3d' },
  label_town: { 'text-color': '#2e2e2e' },
  label_state: { 'text-color': '#7a7a7a' },
  label_city: { 'text-color': '#1f1f1f' },
  label_city_capital: { 'text-color': '#1a1a1a' },
};

export interface RouteColors {
  casing: string;
  route: string;
  traveled: string;
}

export const ROUTE_WIDTHS = { casing: 7, route: 3.5, traveled: 4.5 } as const;

/** Where a trip began and where it ended. Same two colours on every map. */
export const ROUTE_ENDPOINTS = {
  start: VehicleStatusColors.moving,
  end: VehicleStatusColors.offline,
} as const;

/**
 * How a trip is drawn on the map.
 *
 * A single fixed colour cannot serve both basemaps: the old grey route was
 * grey on the dark style's grey, which erased the trip. Every line therefore
 * gets a casing in the opposite direction from the ground it sits on, which is
 * what keeps it readable over roads, water and satellite alike. The travelled
 * greens are their own shades, not the status green — they are drawn over the
 * basemap, not beside a legend.
 */
export function getRouteColors(isDarkMap: boolean): RouteColors {
  return isDarkMap
    ? { casing: '#05080b', route: '#a3b3c4', traveled: '#34d399' }
    : { casing: '#ffffff', route: '#4b5b6b', traveled: '#047857' };
}

export type EcoBand = 'Green' | 'Yellow' | 'Red';

/** The colour each band is drawn in. Grey is "not scored", not a fourth band. */
export const ECO_LEVEL_COLORS: Record<EcoBand, string> = {
  Green: VehicleStatusColors.moving,
  Yellow: VehicleStatusColors.idle,
  Red: VehicleStatusColors.offline,
};

export const ECO_UNSCORED_COLOR = '#8f8f8f';
