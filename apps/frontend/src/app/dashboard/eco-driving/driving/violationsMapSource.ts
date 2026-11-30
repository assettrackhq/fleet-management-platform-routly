import type * as maplibregl from 'maplibre-gl';
import type { DrivingPin } from '@/lib/api';
import { resolveMapFonts } from '@/lib/mapStyle';
import { type SeverityPaint, severityPaint } from './severityTone';

/** Pins as a clustered GeoJSON source: proximity clusters, severity colours. */
export function pinsGeojson(pins: DrivingPin[], paint: SeverityPaint): GeoJSON.FeatureCollection {
  return {
    type: 'FeatureCollection',
    features: pins.map((p, i) => ({
      type: 'Feature',
      id: i,
      properties: { severity: p.severity, count: p.count, color: paint(p.severity) },
      geometry: { type: 'Point', coordinates: [p.lon, p.lat] },
    })),
  };
}

/** Clusters (click zooms in), severity pins, and a hidden heat layer. */
export function addViolationLayers(map: maplibregl.Map, data: GeoJSON.FeatureCollection): void {
  if (map.getSource('violations')) return;
  // Clusters carry no severity: they take the "other"/info tone, same resolver
  // as the pins above, resolved once for this layer set.
  const paint = severityPaint();
  map.addSource('violations', { type: 'geojson', data, cluster: true, clusterRadius: 60 });
  map.addLayer({
    id: 'clusters',
    type: 'circle',
    source: 'violations',
    filter: ['has', 'point_count'],
    paint: {
      'circle-color': paint(''),
      'circle-radius': ['step', ['get', 'point_count'], 18, 20, 24, 100, 30],
      'circle-opacity': 0.85,
    },
  });
  map.addLayer({
    id: 'cluster-count',
    type: 'symbol',
    source: 'violations',
    filter: ['has', 'point_count'],
    layout: {
      'text-field': '{point_count_abbreviated}',
      'text-size': 12,
      'text-font': resolveMapFonts(true),
    },
    paint: { 'text-color': '#ffffff' },
  });
  map.addLayer({
    id: 'pins',
    type: 'circle',
    source: 'violations',
    filter: ['!', ['has', 'point_count']],
    paint: {
      'circle-color': ['get', 'color'],
      'circle-radius': 7,
      'circle-stroke-width': 2,
      'circle-stroke-color': '#ffffff',
    },
  });
  map.addLayer({
    id: 'heat',
    type: 'heatmap',
    source: 'violations',
    layout: { visibility: 'none' },
    paint: { 'heatmap-opacity': 0.7 },
  });
}

/** Click a cluster and the camera dives into it. */
export function zoomClusterHandler(map: maplibregl.Map) {
  return (e: maplibregl.MapMouseEvent & { features?: maplibregl.MapGeoJSONFeature[] }) => {
    const feature = e.features?.[0];
    const id = feature?.properties?.cluster_id;
    if (!feature || id === undefined) return;
    const coords = (feature.geometry as GeoJSON.Point).coordinates as [number, number];
    const source = map.getSource('violations') as maplibregl.GeoJSONSource | undefined;
    void source
      ?.getClusterExpansionZoom(Number(id))
      .then((zoom) => map.easeTo({ center: coords, zoom }))
      .catch(() => {});
  };
}
