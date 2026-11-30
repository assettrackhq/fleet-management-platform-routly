import type * as maplibregl from 'maplibre-gl';
import { useEffect } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useMapInstance } from '@/components/map/useMapInstance';
import { GEOFENCE_FILL_COLOR, GEOFENCE_FILL_OPACITY, GEOFENCE_STROKE_COLOR } from './constants';
import type { GeofenceGeometry } from './types';
import { circleToPolygon, getBounds } from './utils';

interface MiniMapPreviewProps {
  geometry: GeofenceGeometry | null;
  color?: string;
  onClick?: () => void;
  /** Names the overlay button for a screen reader. Required with `onClick`. */
  actionLabel?: string;
  className?: string;
}

export function MiniMapPreview({
  geometry,
  color = GEOFENCE_FILL_COLOR,
  onClick,
  actionLabel,
  className,
}: MiniMapPreviewProps) {
  const { containerRef, mapRef, isLoaded } = useMapInstance({
    zoom: 1.5,
    interactive: false,
  });

  // Update map when geometry changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;

    // Get coordinates
    let coords: [number, number][] = [];
    if (geometry?.type === 'CIRCLE') {
      coords = circleToPolygon(geometry.center, geometry.radius).geometry.coordinates[0] as [
        number,
        number,
      ][];
    } else if (geometry?.type === 'POLYGON') {
      coords = geometry.coordinates;
    }

    if (coords.length === 0) return;

    // Create GeoJSON
    const geojson = {
      type: 'FeatureCollection' as const,
      features: [
        {
          type: 'Feature' as const,
          properties: {},
          geometry: {
            type: 'Polygon' as const,
            coordinates: [[...coords, coords[0]]],
          },
        },
      ],
    };

    // Update or add source
    const sourceId = 'preview-source';
    if (map.getSource(sourceId)) {
      (map.getSource(sourceId) as maplibregl.GeoJSONSource).setData(geojson);
    } else {
      map.addSource(sourceId, { type: 'geojson', data: geojson });

      map.addLayer({
        id: 'preview-fill',
        type: 'fill',
        source: sourceId,
        paint: { 'fill-color': color, 'fill-opacity': GEOFENCE_FILL_OPACITY },
      });

      map.addLayer({
        id: 'preview-stroke',
        type: 'line',
        source: sourceId,
        paint: { 'line-color': GEOFENCE_STROKE_COLOR, 'line-width': 2 },
      });
    }

    if (map.getLayer('preview-fill')) {
      map.setPaintProperty('preview-fill', 'fill-color', color);
    }

    // Fit bounds
    const bounds = getBounds(coords);
    if (bounds) {
      map.fitBounds([bounds.sw, bounds.ne], { padding: 20, duration: 0 });
    }
  }, [geometry, isLoaded, color, mapRef]);

  if (!geometry) return null;

  const base = `w-full h-32 rounded-md overflow-hidden border border-border ${className || ''}`;

  // Without `onClick` this is a picture of a geofence and takes none of a
  // control's behaviour.
  if (!onClick) {
    return <div ref={containerRef} className={base} />;
  }

  // A real button over the map rather than a div carrying `role="button"`:
  // MapLibre mounts its own canvas and control containers — divs — inside
  // whatever element it is given, and a button may not contain those. Laying
  // one over the preview gets the focus ring, the Enter and Space handling and
  // the announced role for free, and the map keeps a plain div to fill.
  return (
    <div className={`relative ${base} cursor-pointer hover:border-accent`}>
      <div ref={containerRef} className="absolute inset-0" />
      <button
        type="button"
        onClick={onClick}
        aria-label={actionLabel}
        className="absolute inset-0 rounded-md focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
      />
    </div>
  );
}
