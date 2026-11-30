import * as maplibregl from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import 'maplibre-gl/dist/maplibre-gl.css';
import { DEFAULT_CENTER, DEFAULT_ZOOM } from '@/components/map/constants';
import { fitToPoints } from '@/components/map/fitBounds';
import { getRouteColors, ROUTE_WIDTHS, type RouteColors } from '@/components/map/routeStyle';
import type { MapVehicleRow } from '@/components/map/types';
import { useMapAppearance, useMapInstance } from '@/components/map/useMapInstance';
import {
  createMarkerElement,
  type VehicleMarkerElement,
} from '@/components/map/utils/createMarker';
import { useMapFocus } from '@/components/vehicle/mapFocus';
import { addFocusLayers, showFocus, type TrackPoint } from './focusLayers';

interface MiniMapProps {
  /** The period's track, oldest first. */
  track: TrackPoint[];
  /** Where the vehicle is now; drawn over the end of the track. */
  vehicle: MapVehicleRow | null;
}

const SOURCE = 'vehicle-track';

function addTrackLayers(map: maplibregl.Map, colors: RouteColors) {
  map.addSource(SOURCE, {
    type: 'geojson',
    data: { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [] } },
  });
  // Casing first, so the line reads over roads and water on either basemap.
  map.addLayer({
    id: `${SOURCE}-casing`,
    type: 'line',
    source: SOURCE,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': colors.casing, 'line-width': ROUTE_WIDTHS.casing, 'line-opacity': 0.55 },
  });
  map.addLayer({
    id: SOURCE,
    type: 'line',
    source: SOURCE,
    layout: { 'line-join': 'round', 'line-cap': 'round' },
    paint: { 'line-color': colors.traveled, 'line-width': ROUTE_WIDTHS.route },
  });
}

/**
 * The period's track and the vehicle on it, in the "Now" column (spec V2).
 *
 * Built on the app's own map instance and route styling, the ones the trip
 * playback draws with, so a track looks the same on both pages. Framed once
 * per track rather than on every live poll, so a reader who zoomed in stays
 * where they put the camera.
 */
export default function MiniMap({ track, vehicle }: MiniMapProps) {
  const { isDarkMap } = useMapAppearance();
  const colors = useMemo(() => getRouteColors(isDarkMap), [isDarkMap]);
  const onLoad = useCallback(
    (map: maplibregl.Map) => {
      addTrackLayers(map, colors);
      addFocusLayers(map, colors);
    },
    [colors]
  );
  const { focus } = useMapFocus();
  const { containerRef, mapRef, isLoaded } = useMapInstance({
    center: DEFAULT_CENTER,
    zoom: DEFAULT_ZOOM,
    onLoad,
  });
  const marker = useRef<{ marker: maplibregl.Marker; element: VehicleMarkerElement } | null>(null);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;
    const source = map.getSource(SOURCE) as maplibregl.GeoJSONSource | undefined;
    source?.setData({
      type: 'Feature',
      properties: {},
      geometry: { type: 'LineString', coordinates: track.map((p) => [p.lon, p.lat]) },
    });
  }, [track, isLoaded, mapRef]);

  useEffect(() => {
    const map = mapRef.current;
    if (map && isLoaded) showFocus(map, track, focus, SOURCE);
  }, [focus, track, isLoaded, mapRef]);

  // The current point, drawn with the fleet map's own marker.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded) return;
    if (!vehicle || vehicle.lat === null || vehicle.lng === null) {
      marker.current?.marker.remove();
      marker.current = null;
      return;
    }
    if (marker.current) {
      marker.current.marker.setLngLat([vehicle.lng, vehicle.lat]);
      marker.current.element.update(vehicle);
    } else {
      const element = createMarkerElement(vehicle);
      const instance = new maplibregl.Marker({ element: element.root })
        .setLngLat([vehicle.lng, vehicle.lat])
        .addTo(map);
      marker.current = { marker: instance, element };
    }
  }, [vehicle, isLoaded, mapRef]);

  // A style change rebuilds the map, and a marker on the old one goes with it.
  // biome-ignore lint/correctness/useExhaustiveDependencies: each load is the trigger; the cleanup drops the old map's marker.
  useEffect(
    () => () => {
      marker.current?.marker.remove();
      marker.current = null;
    },
    [isLoaded]
  );

  const hasPosition = vehicle?.lat != null && vehicle.lng != null;
  const frameKey = `${track.length}:${track[0]?.lat}:${track.at(-1)?.lat}:${hasPosition}`;
  const frameRef = useRef('');
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isLoaded || frameRef.current === frameKey) return;
    const points = track.map((p) => ({ lat: p.lat, lng: p.lon }));
    if (vehicle?.lat != null && vehicle.lng != null) {
      points.push({ lat: vehicle.lat, lng: vehicle.lng });
    }
    if (fitToPoints(map, points, { padding: 28, maxZoom: 15, singleZoom: 14, duration: 0 })) {
      frameRef.current = frameKey;
    }
  }, [frameKey, isLoaded, mapRef, track, vehicle]);

  return <div ref={containerRef} className="h-full w-full" />;
}
