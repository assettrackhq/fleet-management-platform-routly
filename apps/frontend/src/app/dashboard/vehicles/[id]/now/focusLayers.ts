import type * as maplibregl from 'maplibre-gl';
import { ROUTE_ENDPOINTS, ROUTE_WIDTHS, type RouteColors } from '@/components/map/routeStyle';
import type { MapFocus } from '@/components/vehicle/mapFocus';

const SPAN = 'vehicle-focus-span';
const POINT = 'vehicle-focus-point';
const EMPTY: GeoJSON.FeatureCollection = { type: 'FeatureCollection', features: [] };

export interface TrackPoint {
  lat: number;
  lon: number;
  timestamp?: string;
}

/** The focus layers, above the track: a brighter, wider stretch and a ringed point. */
export function addFocusLayers(map: maplibregl.Map, colors: RouteColors) {
  map.addSource(SPAN, { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: SPAN,
    type: 'line',
    source: SPAN,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': colors.traveled, 'line-width': ROUTE_WIDTHS.casing },
  });
  map.addSource(POINT, { type: 'geojson', data: EMPTY });
  map.addLayer({
    id: POINT,
    type: 'circle',
    source: POINT,
    paint: {
      'circle-radius': 7,
      'circle-color': ROUTE_ENDPOINTS.end,
      'circle-stroke-color': colors.casing,
      'circle-stroke-width': 2,
    },
  });
}

/**
 * Draws `focus` over `track`, dimming the base line (`baseLayer`) while a
 * stretch is lit so the stretch is what reads. A point is centred; a stretch
 * leaves the camera where the reader put it, since hovering down a list would
 * otherwise swing the map on every row.
 */
export function showFocus(
  map: maplibregl.Map,
  track: TrackPoint[],
  focus: MapFocus | null,
  baseLayer: string
) {
  const span = focus?.span;
  const stretch = span
    ? track.filter((p) => {
        const at = p.timestamp ? Date.parse(p.timestamp) : Number.NaN;
        return at >= span.from && at <= span.to;
      })
    : [];
  (map.getSource(SPAN) as maplibregl.GeoJSONSource | undefined)?.setData(
    stretch.length > 1
      ? {
          type: 'Feature',
          properties: {},
          geometry: { type: 'LineString', coordinates: stretch.map((p) => [p.lon, p.lat]) },
        }
      : EMPTY
  );
  map.setPaintProperty(baseLayer, 'line-opacity', stretch.length > 1 ? 0.35 : 1);

  const point = focus?.point;
  (map.getSource(POINT) as maplibregl.GeoJSONSource | undefined)?.setData(
    point
      ? {
          type: 'Feature',
          properties: {},
          geometry: { type: 'Point', coordinates: [point.lon, point.lat] },
        }
      : EMPTY
  );
  if (point) map.easeTo({ center: [point.lon, point.lat], zoom: Math.max(map.getZoom(), 14) });
}
