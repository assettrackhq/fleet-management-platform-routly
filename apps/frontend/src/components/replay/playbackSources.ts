import type * as maplibregl from 'maplibre-gl';
import { ROUTE_WIDTHS, type RouteColors } from '@/components/map/routeStyle';

/**
 * Two lines from two sources: the whole route in a neutral colour, and the part
 * already played back on top of it.
 */
export function addMapSources(m: maplibregl.Map, routeColors: RouteColors) {
  const emptyLine = {
    type: 'Feature' as const,
    properties: {},
    geometry: { type: 'LineString' as const, coordinates: [] as number[][] },
  };

  m.addSource('full-route', { type: 'geojson', data: emptyLine });
  // Casing first, so the route reads over roads and water on either basemap.
  m.addLayer({
    id: 'full-route-casing',
    type: 'line',
    source: 'full-route',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: {
      'line-color': routeColors.casing,
      'line-width': ROUTE_WIDTHS.casing,
      'line-opacity': 0.55,
    },
  });
  m.addLayer({
    id: 'full-route',
    type: 'line',
    source: 'full-route',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': routeColors.route, 'line-width': ROUTE_WIDTHS.route },
  });

  m.addSource('traveled-route', { type: 'geojson', data: emptyLine });
  m.addLayer({
    id: 'traveled-route',
    type: 'line',
    source: 'traveled-route',
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': routeColors.traveled, 'line-width': ROUTE_WIDTHS.traveled },
  });
}

export function updateSource(m: maplibregl.Map, id: string, coordinates: number[][]) {
  const source = m.getSource(id) as maplibregl.GeoJSONSource;
  if (source) {
    source.setData({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates },
    });
  }
}
