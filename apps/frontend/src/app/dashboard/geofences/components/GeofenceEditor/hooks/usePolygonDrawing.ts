import type { Map } from 'maplibre-gl';
import { useCallback, useEffect, useState } from 'react';
import { MIN_POLYGON_POINTS } from '../constants';
import { createPolygonFeature } from '../utils';
import { useMapLayers } from './useMapLayers';
import { usePolygonEvents } from './usePolygonEvents';

interface UsePolygonDrawingOptions {
  map: Map | null;
  isLoaded: boolean;
  isActive: boolean;
  initialPoints?: [number, number][];
  color?: string;
}

export function usePolygonDrawing({
  map,
  isLoaded,
  isActive,
  initialPoints = [],
  color,
}: UsePolygonDrawingOptions) {
  const [points, setPoints] = useState<[number, number][]>(initialPoints);
  const [isComplete, setIsComplete] = useState(initialPoints.length >= MIN_POLYGON_POINTS);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [hoverIndex, setHoverIndex] = useState<number | null>(null);

  const { updatePolygon, updateVertices, clearLayers } = useMapLayers({
    map,
    isLoaded,
    color,
  });

  const { handleMapClick, handleMouseDown, handleMouseMove, handleMouseUp } = usePolygonEvents({
    map,
    isActive,
    points,
    setPoints,
    isComplete,
    setIsComplete,
    dragIndex,
    setDragIndex,
    setHoverIndex,
  });

  // Calculate midpoints between vertices
  const getMidpoints = useCallback(
    (pts: [number, number][]): [number, number][] => {
      if (pts.length < 2) return [];

      const mids: [number, number][] = [];
      for (let i = 0; i < pts.length; i++) {
        const next = (i + 1) % pts.length;
        if (!isComplete && next === 0) continue;
        mids.push([(pts[i][0] + pts[next][0]) / 2, (pts[i][1] + pts[next][1]) / 2]);
      }
      return mids;
    },
    [isComplete]
  );

  // Update visualization
  useEffect(() => {
    if (points.length === 0) {
      clearLayers();
      return;
    }

    if (points.length >= MIN_POLYGON_POINTS) {
      const feature = createPolygonFeature(points);
      updatePolygon(feature);
    } else {
      updatePolygon(null);
    }

    const midpoints = isComplete ? getMidpoints(points) : [];
    updateVertices(points, midpoints);
  }, [points, isComplete, updatePolygon, updateVertices, clearLayers, getMidpoints]);

  // Attach event listeners
  useEffect(() => {
    if (!map || !isLoaded || !isActive) return;

    map.on('click', handleMapClick);
    map.on('mousedown', handleMouseDown);
    map.on('mousemove', handleMouseMove);
    map.on('mouseup', handleMouseUp);

    if (!isComplete) {
      map.getCanvas().style.cursor = 'crosshair';
    }

    return () => {
      map.off('click', handleMapClick);
      map.off('mousedown', handleMouseDown);
      map.off('mousemove', handleMouseMove);
      map.off('mouseup', handleMouseUp);
      map.getCanvas().style.cursor = '';
    };
  }, [
    map,
    isLoaded,
    isActive,
    handleMapClick,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    isComplete,
  ]);

  // Add point at index
  const addPointAt = useCallback((index: number, coord: [number, number]) => {
    setPoints((prev) => {
      const newPoints = [...prev];
      newPoints.splice(index + 1, 0, coord);
      return newPoints;
    });
  }, []);

  // Remove point
  const removePoint = useCallback(
    (index: number) => {
      if (points.length <= MIN_POLYGON_POINTS && isComplete) return;
      setPoints((prev) => prev.filter((_, i) => i !== index));
      if (points.length - 1 < MIN_POLYGON_POINTS) {
        setIsComplete(false);
      }
    },
    [points.length, isComplete]
  );

  // Reset
  const reset = useCallback(() => {
    setPoints([]);
    setIsComplete(false);
    setDragIndex(null);
    clearLayers();
  }, [clearLayers]);

  return {
    points,
    setPoints,
    isComplete,
    setIsComplete,
    dragIndex,
    hoverIndex,
    addPointAt,
    removePoint,
    reset,
    geoJSON: points.length >= MIN_POLYGON_POINTS ? createPolygonFeature(points) : null,
  };
}
