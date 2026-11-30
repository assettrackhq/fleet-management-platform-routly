import area from '@turf/area';
import type { Feature, Polygon } from 'geojson';
import i18n from '@/i18n';
import { formatDistance } from '@/lib/formatters';
import { formatNumber } from '@/lib/locale';

/**
 * Calculate area of a polygon in square meters
 */
export function calculateArea(coordinates: [number, number][]): number {
  if (coordinates.length < 3) return 0;

  const polygon = createPolygonFeature(coordinates);
  return polygon ? area(polygon) : 0;
}

/**
 * Calculate area of a circle in square meters
 */
export function calculateCircleArea(radius: number): number {
  return Math.PI * radius * radius;
}

/**
 * Format area for display
 */
export function formatArea(m2: number): string {
  if (m2 < 10000) {
    return `${formatNumber(Math.round(m2))} ${i18n.t('format.units.m2')}`;
  }
  const km2 = m2 / 1000000;
  return `${formatNumber(km2, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} ${i18n.t('format.units.km2')}`;
}

/**
 * Format radius for display
 */
export function formatRadius(meters: number): string {
  if (meters < 1000) {
    return `${Math.round(meters)} ${i18n.t('format.units.m')}`;
  }
  return formatDistance(meters / 1000);
}

/**
 * Get bounds of coordinates
 */
export function getBounds(
  coordinates: [number, number][]
): { sw: [number, number]; ne: [number, number] } | null {
  if (coordinates.length === 0) return null;

  let minLng = Infinity,
    maxLng = -Infinity;
  let minLat = Infinity,
    maxLat = -Infinity;

  for (const [lng, lat] of coordinates) {
    minLng = Math.min(minLng, lng);
    maxLng = Math.max(maxLng, lng);
    minLat = Math.min(minLat, lat);
    maxLat = Math.max(maxLat, lat);
  }

  return {
    sw: [minLng, minLat],
    ne: [maxLng, maxLat],
  };
}

/**
 * Create a GeoJSON Feature from coordinates
 */
export function createPolygonFeature(coordinates: [number, number][]): Feature<Polygon> | null {
  if (coordinates.length < 3) return null;

  return {
    type: 'Feature',
    properties: {},
    geometry: {
      type: 'Polygon',
      coordinates: [[...coordinates, coordinates[0]]],
    },
  };
}
