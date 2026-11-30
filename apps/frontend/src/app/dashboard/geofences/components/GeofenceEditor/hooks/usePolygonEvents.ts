import type { Map, MapMouseEvent } from 'maplibre-gl';
import { useCallback, useRef } from 'react';
import { MAX_POLYGON_POINTS, MIN_POLYGON_POINTS } from '../constants';
import { getDistance } from '../utils';

interface UsePolygonEventsOptions {
  map: Map | null;
  isActive: boolean;
  points: [number, number][];
  setPoints: React.Dispatch<React.SetStateAction<[number, number][]>>;
  isComplete: boolean;
  setIsComplete: React.Dispatch<React.SetStateAction<boolean>>;
  dragIndex: number | null;
  setDragIndex: React.Dispatch<React.SetStateAction<number | null>>;
  setHoverIndex: React.Dispatch<React.SetStateAction<number | null>>;
}

export function usePolygonEvents({
  map,
  isActive,
  points,
  setPoints,
  isComplete,
  setIsComplete,
  dragIndex,
  setDragIndex,
  setHoverIndex,
}: UsePolygonEventsOptions) {
  const lastClickTime = useRef<number>(0);

  // Find nearest vertex index
  const findNearestVertex = useCallback(
    (lngLat: [number, number], maxDistance: number = 15): number | null => {
      let nearest: number | null = null;
      let minDist = maxDistance;

      points.forEach((point, idx) => {
        const dist = getDistance(lngLat, point);
        if (dist < minDist) {
          minDist = dist;
          nearest = idx;
        }
      });

      return nearest;
    },
    [points]
  );

  // Handle map click
  const handleMapClick = useCallback(
    (e: MapMouseEvent) => {
      if (!isActive || dragIndex !== null) return;

      const clickCoord: [number, number] = [e.lngLat.lng, e.lngLat.lat];
      const now = Date.now();
      const isDoubleClick = now - lastClickTime.current < 300;
      lastClickTime.current = now;

      // Check if clicking on first point to close polygon
      if (!isComplete && points.length >= MIN_POLYGON_POINTS) {
        const distToFirst = getDistance(clickCoord, points[0]);
        if (distToFirst < 20) {
          setIsComplete(true);
          return;
        }
      }

      // Double click to complete
      if (isDoubleClick && points.length >= MIN_POLYGON_POINTS) {
        setIsComplete(true);
        return;
      }

      // If already complete, don't add new points on click
      if (isComplete) return;

      // Add new point
      if (points.length < MAX_POLYGON_POINTS) {
        setPoints((prev) => [...prev, clickCoord]);
      }
    },
    [isActive, dragIndex, points, isComplete, setIsComplete, setPoints]
  );

  // Handle mouse down for dragging
  const handleMouseDown = useCallback(
    (e: MapMouseEvent) => {
      if (!isActive || !map) return;

      const nearestIdx = findNearestVertex([e.lngLat.lng, e.lngLat.lat], 30);
      if (nearestIdx !== null) {
        setDragIndex(nearestIdx);
        map.getCanvas().style.cursor = 'grabbing';
        e.preventDefault();
      }
    },
    [isActive, map, findNearestVertex, setDragIndex]
  );

  // Handle mouse move
  const handleMouseMove = useCallback(
    (e: MapMouseEvent) => {
      if (!map) return;

      if (dragIndex !== null) {
        setPoints((prev) => {
          const newPoints = [...prev];
          newPoints[dragIndex] = [e.lngLat.lng, e.lngLat.lat];
          return newPoints;
        });
      } else if (isActive) {
        const nearestIdx = findNearestVertex([e.lngLat.lng, e.lngLat.lat], 30);
        if (nearestIdx !== null) {
          map.getCanvas().style.cursor = 'grab';
          setHoverIndex(nearestIdx);
        } else {
          map.getCanvas().style.cursor = isComplete ? '' : 'crosshair';
          setHoverIndex(null);
        }
      }
    },
    [map, dragIndex, isActive, isComplete, findNearestVertex, setPoints, setHoverIndex]
  );

  // Handle mouse up
  const handleMouseUp = useCallback(() => {
    if (dragIndex !== null && map) {
      setDragIndex(null);
      map.getCanvas().style.cursor = '';
    }
  }, [dragIndex, map, setDragIndex]);

  return {
    handleMapClick,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
  };
}
