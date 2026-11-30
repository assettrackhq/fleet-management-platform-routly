import type { Map, MapMouseEvent } from 'maplibre-gl';
import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_RADIUS, MAX_RADIUS, MIN_RADIUS } from '../constants';
import { circleToPolygon, getCircleEdgePoint, getDistance } from '../utils';
import { useMapLayers } from './useMapLayers';

interface UseCircleDrawingOptions {
  map: Map | null;
  isLoaded: boolean;
  isActive: boolean;
  initialCenter?: [number, number] | null;
  initialRadius?: number;
  color?: string;
}

export function useCircleDrawing({
  map,
  isLoaded,
  isActive,
  initialCenter = null,
  initialRadius = DEFAULT_RADIUS,
  color,
}: UseCircleDrawingOptions) {
  const [center, setCenter] = useState<[number, number] | null>(initialCenter);
  const [radius, setRadius] = useState(initialRadius);
  const [isDragging, setIsDragging] = useState(false);

  const { updatePolygon, updateVertices, clearLayers } = useMapLayers({
    map,
    isLoaded,
    color,
  });

  // Update map visualization when center/radius changes
  useEffect(() => {
    if (!center) {
      clearLayers();
      return;
    }

    const feature = circleToPolygon(center, radius);
    updatePolygon(feature);

    // Show center and edge handle
    const edgePoint = getCircleEdgePoint(center, radius);
    updateVertices([center, edgePoint]);
  }, [center, radius, updatePolygon, updateVertices, clearLayers]);

  // Handle map click to set center
  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      if (!isActive || isDragging) return;
      const newCenter: [number, number] = [e.lngLat.lng, e.lngLat.lat];
      setCenter(newCenter);

      // Auto-zoom to show the circle properly
      if (map) {
        // Calculate appropriate zoom level based on radius
        // At zoom 14, roughly 1km fits nicely
        const zoomForRadius = Math.max(10, 14 - Math.log2(radius / 500));
        map.flyTo({
          center: newCenter,
          zoom: Math.min(zoomForRadius, 16),
          duration: 500,
        });
      }
    },
    [isActive, isDragging, map, radius]
  );

  // Handle drag start on edge handle
  const handleMouseDown = useCallback(
    (e: MapMouseEvent) => {
      if (!isActive || !center || !map) return;

      const edgePoint = getCircleEdgePoint(center, radius);
      const clickDist = getDistance([e.lngLat.lng, e.lngLat.lat], edgePoint);

      // Check if click is near edge handle (within 20 meters or 10px visual)
      if (clickDist < Math.max(20, radius * 0.05)) {
        setIsDragging(true);
        map.getCanvas().style.cursor = 'grabbing';
        e.preventDefault();
      }
    },
    [isActive, center, radius, map]
  );

  // Handle drag to resize
  const handleMouseMove = useCallback(
    (e: MapMouseEvent) => {
      if (!isDragging || !center) return;

      const newRadius = Math.max(
        MIN_RADIUS,
        Math.min(MAX_RADIUS, getDistance(center, [e.lngLat.lng, e.lngLat.lat]))
      );
      setRadius(newRadius);
    },
    [isDragging, center]
  );

  // Handle drag end
  const handleMouseUp = useCallback(() => {
    if (isDragging && map) {
      setIsDragging(false);
      map.getCanvas().style.cursor = '';
    }
  }, [isDragging, map]);

  // Attach/detach event listeners
  useEffect(() => {
    if (!map || !isLoaded || !isActive) return;

    map.on('click', handleMapClick);
    map.on('mousedown', handleMouseDown);
    map.on('mousemove', handleMouseMove);
    map.on('mouseup', handleMouseUp);

    return () => {
      map.off('click', handleMapClick);
      map.off('mousedown', handleMouseDown);
      map.off('mousemove', handleMouseMove);
      map.off('mouseup', handleMouseUp);
    };
  }, [map, isLoaded, isActive, handleMapClick, handleMouseDown, handleMouseMove, handleMouseUp]);

  // Reset function
  const reset = useCallback(() => {
    setCenter(null);
    setRadius(DEFAULT_RADIUS);
    clearLayers();
  }, [clearLayers]);

  // Clamp radius within bounds and adjust zoom if needed
  const setRadiusClamped = useCallback(
    (value: number) => {
      const newRadius = Math.max(MIN_RADIUS, Math.min(MAX_RADIUS, value));
      setRadius(newRadius);

      // Adjust zoom to keep circle visible when radius changes significantly
      if (map && center) {
        const currentZoom = map.getZoom();
        const idealZoom = Math.max(10, 14 - Math.log2(newRadius / 500));
        // Only adjust if current zoom is too far out to see the circle
        if (currentZoom < idealZoom - 2) {
          map.flyTo({
            center,
            zoom: Math.min(idealZoom, 16),
            duration: 300,
          });
        }
      }
    },
    [map, center]
  );

  return {
    center,
    radius,
    setCenter,
    setRadius: setRadiusClamped,
    isDragging,
    isComplete: center !== null,
    reset,
    geoJSON: center ? circleToPolygon(center, radius) : null,
  };
}
