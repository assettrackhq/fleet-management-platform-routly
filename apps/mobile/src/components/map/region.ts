import type { MapRegion } from './types';

/**
 * A camera position MapLibre will accept.
 *
 * MapLibre builds its initial camera in C++ and throws — taking the process
 * with it, since a C++ exception crossing into Objective-C aborts — rather
 * than clamping when it is handed a coordinate or a zoom it cannot use. There
 * is no catching that from JavaScript, so nothing invalid may leave here.
 *
 * The values are not hypothetical: a zone's zoom is derived from its radius
 * with a logarithm, and a radius of zero or a missing one turns that into
 * negative infinity.
 */

/** Berlin at a continental zoom — visible, and obviously not a real fix. */
export const DEFAULT_REGION: MapRegion = { latitude: 52.52, longitude: 13.405, zoom: 5 };

const MIN_ZOOM = 1;
const MAX_ZOOM = 20;

function isUsable(value: number): boolean {
  return Number.isFinite(value);
}

export function safeRegion(region?: MapRegion): MapRegion {
  if (!region) return DEFAULT_REGION;

  const { latitude, longitude, zoom } = region;
  if (!isUsable(latitude) || !isUsable(longitude)) return DEFAULT_REGION;
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return DEFAULT_REGION;

  return {
    latitude,
    longitude,
    zoom: isUsable(zoom) ? Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom)) : DEFAULT_REGION.zoom,
  };
}
