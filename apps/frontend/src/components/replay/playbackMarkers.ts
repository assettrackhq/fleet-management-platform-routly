import * as maplibregl from 'maplibre-gl';
import type { RefObject } from 'react';
import { ROUTE_ENDPOINTS, type RouteColors } from '@/components/map/routeStyle';
import { createEndpointPopup } from '@/components/map/vehiclePopup';
import type { PlaybackPoint } from '@/hooks/usePlayback';
import type { TrackPoint } from '@/lib/api';
import { createPlaybackMarkerElement } from './playbackMarker';

export interface EndpointLabels {
  start: string;
  end: string;
  unknownAddress: string;
}

/**
 * The two endpoint badges, created once and moved when another track loads.
 * The caller owns the marker refs so it can remove them with the map.
 */
export function updateStartEndMarkers(
  m: maplibregl.Map,
  startMarker: RefObject<maplibregl.Marker | null>,
  endMarker: RefObject<maplibregl.Marker | null>,
  points: TrackPoint[],
  labels: EndpointLabels,
  startAddr?: string,
  endAddr?: string
) {
  const first = points[0];
  const last = points[points.length - 1];

  if (!startMarker.current) {
    startMarker.current = new maplibregl.Marker({ color: ROUTE_ENDPOINTS.start })
      .setLngLat([first.lon, first.lat])
      .setPopup(
        new maplibregl.Popup().setDOMContent(
          createEndpointPopup(labels.start, startAddr || labels.unknownAddress)
        )
      )
      .addTo(m);
  } else {
    startMarker.current.setLngLat([first.lon, first.lat]);
  }

  if (!endMarker.current) {
    endMarker.current = new maplibregl.Marker({ color: ROUTE_ENDPOINTS.end })
      .setLngLat([last.lon, last.lat])
      .setPopup(
        new maplibregl.Popup().setDOMContent(
          createEndpointPopup(labels.end, endAddr || labels.unknownAddress)
        )
      )
      .addTo(m);
  } else {
    endMarker.current.setLngLat([last.lon, last.lat]);
  }
}

/** The single moving vehicle badge, created on first use and moved every frame. */
export function updateVehicleMarker(
  m: maplibregl.Map,
  vehicleMarker: RefObject<maplibregl.Marker | null>,
  point: PlaybackPoint,
  bearing: number,
  routeColors: RouteColors
) {
  if (!vehicleMarker.current) {
    const el = createPlaybackMarkerElement(routeColors);
    vehicleMarker.current = new maplibregl.Marker({
      element: el,
      rotationAlignment: 'map',
    })
      .setLngLat([point.lon, point.lat])
      .addTo(m);
  }

  vehicleMarker.current.setLngLat([point.lon, point.lat]);
  vehicleMarker.current.setRotation(bearing);
}
