import * as maplibregl from 'maplibre-gl';

/**
 * Frame a set of points.
 *
 * Every map in the app needs this and each had written it again, with a
 * different answer for the one case that matters: a single point has no extent,
 * so `fitBounds` on it zooms to the maximum the style allows and drops the
 * viewer onto a rooftop. One point is a fly-to at a sensible zoom instead.
 */

export interface Point {
  lat: number;
  lng: number;
}

export interface FitOptions {
  padding?: number;
  /** Never zoom past this when framing several points. */
  maxZoom?: number;
  /** Zoom used when there is only one point to look at. */
  singleZoom?: number;
  duration?: number;
}

export function fitToPoints(
  map: maplibregl.Map | null,
  points: Point[],
  { padding = 48, maxZoom = 13, singleZoom = 13, duration = 700 }: FitOptions = {},
  /**
   * Merged into every camera event this move fires. Pass `APP_CAMERA_MOVE` so a
   * listener can tell the framing from a drag — see `cameraMoves.ts`.
   */
  eventData?: object
): boolean {
  if (!map || points.length === 0) return false;

  if (points.length === 1) {
    map.easeTo({ center: [points[0].lng, points[0].lat], zoom: singleZoom, duration }, eventData);
    return true;
  }

  const bounds = new maplibregl.LngLatBounds();
  points.forEach((p) => bounds.extend([p.lng, p.lat]));
  map.fitBounds(bounds, { padding, maxZoom, duration }, eventData);
  return true;
}

/** True when any point has drifted outside what the map currently shows. */
export function hasPointOutsideView(map: maplibregl.Map | null, points: Point[]): boolean {
  if (!map || points.length === 0) return false;
  const bounds = map.getBounds();
  return points.some((p) => !bounds.contains([p.lng, p.lat]));
}
