import type * as maplibregl from 'maplibre-gl';
import { getRouteColors, ROUTE_WIDTHS } from '@/components/map/routeStyle';

/** The drill-down's track: a casing line under the line itself. */
export const OVERLAY_TRACK = 'drill-track';
/** The drill-down's ringed points: a track's two ends, or one place. */
export const OVERLAY_POINTS = 'drill-points';
export const EMPTY_OVERLAY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

/**
 * The drill-down's sources and layers, empty until `useMapOverlay` fills them.
 *
 * Added on `load` with the fleet's own layers, and before them, so the track
 * lies under the markers and the unit itself stays clickable on it. A basemap
 * switch builds a new instance, whose `load` adds them again in its colours.
 */
export function addOverlayLayers(map: maplibregl.Map, isDark: boolean) {
  const colors = getRouteColors(isDark);
  const line = { 'line-join': 'round', 'line-cap': 'round' } as const;
  map.addSource(OVERLAY_TRACK, { type: 'geojson', data: EMPTY_OVERLAY });
  map.addLayer({
    id: `${OVERLAY_TRACK}-casing`,
    type: 'line',
    source: OVERLAY_TRACK,
    layout: line,
    paint: {
      'line-color': colors.casing,
      'line-width': ROUTE_WIDTHS.casing,
      'line-opacity': 0.55,
    },
  });
  map.addLayer({
    id: OVERLAY_TRACK,
    type: 'line',
    source: OVERLAY_TRACK,
    layout: line,
    paint: { 'line-color': colors.traveled, 'line-width': ROUTE_WIDTHS.route },
  });
  map.addSource(OVERLAY_POINTS, { type: 'geojson', data: EMPTY_OVERLAY });
  map.addLayer({
    id: OVERLAY_POINTS,
    type: 'circle',
    source: OVERLAY_POINTS,
    paint: {
      'circle-radius': 7,
      'circle-color': ['get', 'color'],
      'circle-stroke-color': colors.casing,
      'circle-stroke-width': 2,
    },
  });
}
