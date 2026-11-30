import type * as maplibregl from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import 'maplibre-gl/dist/maplibre-gl.css';
import { fitToPoints } from '@/components/map/fitBounds';
import { getRouteColors } from '@/components/map/routeStyle';
import { useMapAppearance, useMapInstance } from '@/components/map/useMapInstance';
import type { PlaybackPoint } from '@/hooks/usePlayback';
import type { TrackPoint } from '@/lib/api';
import { PlaybackEventMarkers } from './PlaybackEventMarkers';
import { calculateBearing, resolvePlaybackBearing } from './playbackMarker';
import { updateStartEndMarkers, updateVehicleMarker } from './playbackMarkers';
import { addMapSources, updateSource } from './playbackSources';

interface PlaybackMapProps {
  track: TrackPoint[];
  currentIndex: number;
  currentPoint: PlaybackPoint | null;
  isPlaying: boolean;
  isFollowing: boolean;
  vehicleId?: string;
  startTime?: string;
  endTime?: string;
  startAddress?: string;
  endAddress?: string;
  className?: string;
}

export function PlaybackMap({
  track,
  currentIndex,
  currentPoint,
  isPlaying,
  isFollowing,
  vehicleId,
  startTime,
  endTime,
  startAddress,
  endAddress,
  className = '',
}: PlaybackMapProps) {
  const { t } = useTranslation();
  const vehicleMarker = useRef<maplibregl.Marker | null>(null);
  const startMarker = useRef<maplibregl.Marker | null>(null);
  const endMarker = useRef<maplibregl.Marker | null>(null);
  const lastBearing = useRef(0);
  // Incrementally-maintained traveled polyline coords for the passed track samples
  // (indices 0..currentIndex). Avoids rebuilding the whole array every frame.
  const traveledCoordsRef = useRef<number[][]>([]);
  const traveledIndexRef = useRef(-1);
  const { isDarkMap } = useMapAppearance();
  const routeColors = useMemo(() => getRouteColors(isDarkMap), [isDarkMap]);

  const onLoad = useCallback(
    (instance: maplibregl.Map) => addMapSources(instance, routeColors),
    [routeColors]
  );

  const {
    containerRef: mapContainer,
    mapRef: map,
    isLoaded: isMapLoaded,
  } = useMapInstance({ onLoad });

  // The markers are MapLibre's, not React's, so they are removed by hand — and
  // they belong to one map instance. A basemap switch builds a new one and
  // `isLoaded` drops until it has loaded, so the markers go with the old map;
  // the effects below see `isLoaded` return and add them to the new one, the
  // vehicle at the current playback position. Event markers do the same,
  // keyed on the loaded instance they are handed.
  useEffect(() => {
    if (!isMapLoaded) return;
    return () => {
      vehicleMarker.current?.remove();
      startMarker.current?.remove();
      endMarker.current?.remove();
      vehicleMarker.current = null;
      startMarker.current = null;
      endMarker.current = null;
    };
  }, [isMapLoaded]);

  // Set up route when track loads.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `updateSource` and `updateStartEndMarkers` read only their arguments, the marker refs and the translation labels.
  useEffect(() => {
    if (!map.current || !isMapLoaded || track.length === 0) return;

    const coordinates = track.map((p) => [p.lon, p.lat]);
    updateSource(map.current, 'full-route', coordinates);
    updateStartEndMarkers(
      map.current,
      startMarker,
      endMarker,
      track,
      {
        start: t('trips.start'),
        end: t('trips.end'),
        unknownAddress: t('trips.unknownAddress'),
      },
      startAddress,
      endAddress
    );
    const initialBearing = calculateBearing(track[0], track[Math.min(1, track.length - 1)]);
    lastBearing.current = initialBearing ?? 0;

    fitToPoints(
      map.current,
      track.map((p) => ({ lat: p.lat, lng: p.lon })),
      { padding: 50, maxZoom: 16 }
    );
  }, [isMapLoaded, startAddress, endAddress, track, map]);

  // Reset the incrementally-maintained traveled coords when the track changes.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new track is the trigger, not an input.
  useEffect(() => {
    traveledCoordsRef.current = [];
    traveledIndexRef.current = -1;
  }, [track]);

  // Maintain the traveled polyline for passed samples (indices 0..currentIndex)
  // incrementally: append only the newly-passed coords on a forward step, or
  // rebuild once when scrubbing backwards. Keyed on currentIndex (not the
  // per-frame currentPoint) so this runs O(1) per advance instead of per frame.
  useEffect(() => {
    if (!map.current || !isMapLoaded || track.length === 0) return;

    const prevIndex = traveledIndexRef.current;
    if (currentIndex > prevIndex) {
      // Forward: push only the samples newly passed since the last update.
      for (let i = Math.max(prevIndex + 1, 0); i <= currentIndex; i++) {
        traveledCoordsRef.current.push([track[i].lon, track[i].lat]);
      }
    } else if (currentIndex < prevIndex) {
      // Seeked backwards: rebuild the passed-samples array once.
      traveledCoordsRef.current = track.slice(0, currentIndex + 1).map((p) => [p.lon, p.lat]);
    }
    traveledIndexRef.current = currentIndex;
  }, [currentIndex, isMapLoaded, track, map]);

  // Per-frame update: move the single interpolated current-position vertex and
  // the vehicle marker. The traveled line is the array of passed samples plus
  // the live current point as its trailing vertex — O(1) work, no full rebuild.
  // biome-ignore lint/correctness/useExhaustiveDependencies: `updateSource` and `updateVehicleMarker` touch only the marker ref and their arguments.
  useEffect(() => {
    if (!map.current || !isMapLoaded || !currentPoint || track.length === 0) return;

    const passed = traveledCoordsRef.current;
    // Push the live current point as the trailing vertex, then pop it after
    // setData so the ref keeps holding only the passed-sample coords.
    passed.push([currentPoint.lon, currentPoint.lat]);
    updateSource(map.current, 'traveled-route', passed);
    passed.pop();
    const bearing = resolvePlaybackBearing(track, currentIndex, currentPoint, lastBearing.current);
    lastBearing.current = bearing;
    updateVehicleMarker(map.current, vehicleMarker, currentPoint, bearing, routeColors);

    if (isFollowing && isPlaying) {
      map.current.easeTo({ center: [currentPoint.lon, currentPoint.lat], duration: 300 });
    }
  }, [currentPoint, currentIndex, isMapLoaded, isFollowing, isPlaying, track, map]);

  // An empty or one-point track never reaches here: `TrackReplay` explains it instead.
  return (
    <>
      <div ref={mapContainer} className={`rounded-md overflow-hidden ${className}`} />
      {vehicleId && startTime && endTime && (
        <PlaybackEventMarkers
          map={isMapLoaded ? map.current : null}
          vehicleId={vehicleId}
          ringColor={routeColors.casing}
          startTime={startTime}
          endTime={endTime}
        />
      )}
    </>
  );
}
