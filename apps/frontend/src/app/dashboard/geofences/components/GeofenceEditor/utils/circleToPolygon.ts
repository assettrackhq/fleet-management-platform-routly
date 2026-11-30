import circle from '@turf/circle';
import destination from '@turf/destination';
import distance from '@turf/distance';
import type { Feature, Polygon } from 'geojson';
import { CIRCLE_SEGMENTS } from '../constants';

/**
 * Convert a circle (center + radius) to a GeoJSON polygon
 * Uses @turf/circle to create an approximate polygon
 */
export function circleToPolygon(
  center: [number, number],
  radius: number,
  steps: number = CIRCLE_SEGMENTS
): Feature<Polygon> {
  // circle() expects radius in kilometers
  const radiusKm = radius / 1000;

  return circle(center, radiusKm, {
    steps,
    units: 'kilometers',
  });
}

/**
 * Create a point on the edge of a circle for the resize handle
 */
export function getCircleEdgePoint(
  center: [number, number],
  radius: number,
  bearing: number = 90 // Default to east
): [number, number] {
  const radiusKm = radius / 1000;
  const point = destination(center, radiusKm, bearing, { units: 'kilometers' });
  return point.geometry.coordinates as [number, number];
}

/**
 * Calculate distance between two points in meters
 */
export function getDistance(point1: [number, number], point2: [number, number]): number {
  return distance(point1, point2, { units: 'meters' });
}
