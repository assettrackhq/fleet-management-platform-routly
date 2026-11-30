import type { Feature, FeatureCollection, Point, Polygon } from 'geojson';
import type { GeoJSONSource, Map } from 'maplibre-gl';
import { useCallback, useEffect } from 'react';
import {
  DRAWING_FILL_COLOR,
  DRAWING_FILL_OPACITY,
  DRAWING_STROKE_COLOR,
  DRAWING_STROKE_WIDTH,
  LAYER_IDS,
  MIDPOINT_RADIUS,
  SOURCE_IDS,
  VERTEX_COLOR,
  VERTEX_RADIUS,
  VERTEX_STROKE_COLOR,
} from '../constants';

interface UseMapLayersOptions {
  map: Map | null;
  isLoaded: boolean;
  color?: string;
}

export function useMapLayers({ map, isLoaded, color = DRAWING_FILL_COLOR }: UseMapLayersOptions) {
  // Initialize sources and layers
  useEffect(() => {
    if (!map || !isLoaded) return;

    // Add geofence source
    if (!map.getSource(SOURCE_IDS.geofence)) {
      map.addSource(SOURCE_IDS.geofence, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    // Add vertices source
    if (!map.getSource(SOURCE_IDS.vertices)) {
      map.addSource(SOURCE_IDS.vertices, {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: [] },
      });
    }

    // Add fill layer
    if (!map.getLayer(LAYER_IDS.fill)) {
      map.addLayer({
        id: LAYER_IDS.fill,
        type: 'fill',
        source: SOURCE_IDS.geofence,
        paint: {
          'fill-color': DRAWING_FILL_COLOR,
          'fill-opacity': DRAWING_FILL_OPACITY,
        },
      });
    }

    // Add stroke layer
    if (!map.getLayer(LAYER_IDS.stroke)) {
      map.addLayer({
        id: LAYER_IDS.stroke,
        type: 'line',
        source: SOURCE_IDS.geofence,
        paint: {
          'line-color': DRAWING_STROKE_COLOR,
          'line-width': DRAWING_STROKE_WIDTH,
        },
      });
    }

    // Add vertices layer
    if (!map.getLayer(LAYER_IDS.vertices)) {
      map.addLayer({
        id: LAYER_IDS.vertices,
        type: 'circle',
        source: SOURCE_IDS.vertices,
        paint: {
          'circle-radius': ['case', ['get', 'isMidpoint'], MIDPOINT_RADIUS, VERTEX_RADIUS],
          'circle-color': VERTEX_COLOR,
          'circle-stroke-color': VERTEX_STROKE_COLOR,
          'circle-stroke-width': 2,
        },
      });
    }

    return () => {
      // Cleanup layers and sources
      [LAYER_IDS.vertices, LAYER_IDS.stroke, LAYER_IDS.fill].forEach((layerId) => {
        if (map.getLayer(layerId)) map.removeLayer(layerId);
      });
      [SOURCE_IDS.geofence, SOURCE_IDS.vertices].forEach((sourceId) => {
        if (map.getSource(sourceId)) map.removeSource(sourceId);
      });
    };
  }, [map, isLoaded]);

  useEffect(() => {
    if (!map || !isLoaded) return;
    if (map.getLayer(LAYER_IDS.fill)) {
      map.setPaintProperty(LAYER_IDS.fill, 'fill-color', color);
    }
  }, [map, isLoaded, color]);

  // Update geofence polygon
  const updatePolygon = useCallback(
    (feature: Feature<Polygon> | null) => {
      if (!map || !isLoaded) return;

      const source = map.getSource(SOURCE_IDS.geofence) as GeoJSONSource | undefined;
      if (source) {
        source.setData(
          feature
            ? { type: 'FeatureCollection', features: [feature] }
            : { type: 'FeatureCollection', features: [] }
        );
      }
    },
    [map, isLoaded]
  );

  // Update vertices
  const updateVertices = useCallback(
    (points: [number, number][], midpoints: [number, number][] = []) => {
      if (!map || !isLoaded) return;

      const features: Feature<Point>[] = [
        ...points.map((coord, idx) => ({
          type: 'Feature' as const,
          properties: { index: idx, isMidpoint: false },
          geometry: { type: 'Point' as const, coordinates: coord },
        })),
        ...midpoints.map((coord, idx) => ({
          type: 'Feature' as const,
          properties: { index: idx, isMidpoint: true },
          geometry: { type: 'Point' as const, coordinates: coord },
        })),
      ];

      const source = map.getSource(SOURCE_IDS.vertices) as GeoJSONSource | undefined;
      if (source) {
        source.setData({ type: 'FeatureCollection', features } as FeatureCollection);
      }
    },
    [map, isLoaded]
  );

  // Clear all layers
  const clearLayers = useCallback(() => {
    updatePolygon(null);
    updateVertices([]);
  }, [updatePolygon, updateVertices]);

  return {
    updatePolygon,
    updateVertices,
    clearLayers,
  };
}
