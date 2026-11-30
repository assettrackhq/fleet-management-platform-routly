import type * as maplibregl from 'maplibre-gl';
import { type RefObject, useEffect, useRef } from 'react';
import { APP_CAMERA_MOVE } from '@/components/map/cameraMoves';
import { fitToPoints } from '@/components/map/fitBounds';
import { ROUTE_ENDPOINTS } from '@/components/map/routeStyle';
import { EMPTY_OVERLAY, OVERLAY_POINTS, OVERLAY_TRACK } from './overlayLayers';

/** A place on the map, as the API spells it. */
interface OverlayPoint {
  lat: number;
  lon: number;
}

/**
 * What the unit panel's drill-down puts on the live map: a trip's track with
 * its two ends, or one point — where an event happened, where a tank filled.
 */
export interface MapOverlay {
  track?: OverlayPoint[];
  point?: OverlayPoint;
}

const NO_TRACK: OverlayPoint[] = [];

function pointFeature(point: OverlayPoint, color: string): GeoJSON.Feature {
  return {
    type: 'Feature',
    properties: { color },
    geometry: { type: 'Point', coordinates: [point.lon, point.lat] },
  };
}

/** The ringed points: a track's start and end, or the one point asked for. */
function pointsOf(overlay: MapOverlay | null): GeoJSON.FeatureCollection {
  const track = overlay?.track ?? [];
  const features: GeoJSON.Feature[] = [];
  if (track.length > 0) {
    features.push(pointFeature(track[0], ROUTE_ENDPOINTS.start));
    if (track.length > 1) features.push(pointFeature(track[track.length - 1], ROUTE_ENDPOINTS.end));
  }
  if (overlay?.point) features.push(pointFeature(overlay.point, ROUTE_ENDPOINTS.end));
  return { type: 'FeatureCollection', features };
}

/**
 * Draws the drill-down's overlay on the live map and frames it once per
 * overlay, so a reader who zooms in afterwards stays where they put the camera.
 */
export function useMapOverlay(
  mapRef: RefObject<maplibregl.Map | null>,
  isLoaded: boolean,
  overlay: MapOverlay | null
) {
  const framed = useRef('');
  const track = overlay?.track ?? NO_TRACK;
  const key = `${track.length}:${track[0]?.lat}:${track.at(-1)?.lon}:${overlay?.point?.lat}:${overlay?.point?.lon}`;

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;
    // The sources come with the fleet's layers on `load` (`setupFleetMapLayers`),
    // so they are here whenever `isLoaded` is; a basemap switch drops them with
    // the old instance, and `isLoaded` comes back once the new one has them.
    const trackSource = map.getSource(OVERLAY_TRACK) as maplibregl.GeoJSONSource | undefined;
    const pointSource = map.getSource(OVERLAY_POINTS) as maplibregl.GeoJSONSource | undefined;
    if (!trackSource || !pointSource) return;
    trackSource.setData(
      track.length > 1
        ? {
            type: 'Feature',
            properties: {},
            geometry: { type: 'LineString', coordinates: track.map((p) => [p.lon, p.lat]) },
          }
        : EMPTY_OVERLAY
    );
    pointSource.setData(pointsOf(overlay));

    const points = [...track, ...(overlay?.point ? [overlay.point] : [])];
    if (points.length === 0) {
      framed.current = '';
      return;
    }
    if (framed.current === key) return;
    const framedNow = fitToPoints(
      map,
      points.map((p) => ({ lat: p.lat, lng: p.lon })),
      { padding: 60, maxZoom: 15, singleZoom: 15 },
      APP_CAMERA_MOVE
    );
    if (framedNow) framed.current = key;
  }, [mapRef, isLoaded, overlay, track, key]);
}
