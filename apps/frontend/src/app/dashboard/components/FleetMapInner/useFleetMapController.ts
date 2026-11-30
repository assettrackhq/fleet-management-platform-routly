import * as maplibregl from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { APP_CAMERA_MOVE } from '@/components/map/cameraMoves';
import { fitToPoints, hasPointOutsideView } from '@/components/map/fitBounds';
import { useMapAppearance, useMapInstance } from '@/components/map/useMapInstance';
import type { VehicleRow } from '@/lib/transformers';
import { DEFAULT_CENTER, hasCoords, SOURCE_ID } from './constants';
import { registerFleetMapInteractions } from './mapInteractions';
import { setupFleetMapLayers } from './mapLayers';
import { ensureVehicleIcons } from './markerIcons';
import { type MapVehicle, vehicleFeatures } from './vehicleFeatures';

export function useFleetMapController(
  vehicles: MapVehicle[],
  selectedId?: string | null,
  onSelectVehicle?: (id: string) => void,
  /** Something of the unit's is drawn and framed; flying to the unit would undo it. */
  holdCamera = false,
  bottomInset = 0,
  focusRequest = 0
) {
  const popup = useRef<maplibregl.Popup | null>(null);
  const [autoFitEnabled, setAutoFitEnabled] = useState(true);
  const [hasUserInteracted, setHasUserInteracted] = useState(false);
  const hasFitOnce = useRef(false);

  const vehiclesWithCoords = useMemo(() => vehicles.filter(hasCoords), [vehicles]);
  // Surfaced rather than silently dropped — see NoPositionNotice.
  const vehiclesWithoutPosition = useMemo(() => vehicles.filter((v) => !hasCoords(v)), [vehicles]);
  const canFit = vehiclesWithCoords.length > 0;

  const features = useMemo(
    () => vehicleFeatures(vehiclesWithCoords, selectedId),
    [vehiclesWithCoords, selectedId]
  );

  const vehicleMapRef = useRef(new Map<string, VehicleRow>());

  // The click handler is registered once, when the map is built. Reading the
  // callback through a ref keeps it current without tearing the map down and
  // rebuilding it every time the parent re-renders with a new function.
  const onSelectRef = useRef(onSelectVehicle);
  useEffect(() => {
    onSelectRef.current = onSelectVehicle;
  }, [onSelectVehicle]);

  useEffect(() => {
    vehicleMapRef.current.clear();
    vehiclesWithCoords.forEach((v) => vehicleMapRef.current.set(v.id, v));
  }, [vehiclesWithCoords]);

  const handleUserInteraction = useCallback(() => {
    setAutoFitEnabled(false);
    setHasUserInteracted(true);
  }, []);

  const { isDarkMap } = useMapAppearance();
  const onLoad = useCallback(
    (instance: maplibregl.Map) => setupFleetMapLayers(instance, isDarkMap),
    [isDarkMap]
  );

  const {
    containerRef: mapContainer,
    mapRef: map,
    isLoaded,
    // Zoom 9 over the default centre meant a first-time visitor's map loaded a
    // city on another continent — fourteen tiles of it — before jumping to the
    // fleet. At a world zoom the cold start costs a handful of tiles and points
    // at nowhere in particular, which is the honest thing to show when the
    // fleet's position is still on its way. Anyone who has been here before
    // opens on their own fleet, from the remembered camera.
  } = useMapInstance({ center: DEFAULT_CENTER, zoom: 2, onLoad, persistKey: 'fleet' });

  const fitToVehicles = useCallback(() => {
    if (!isLoaded) return;
    // The first framing is a jump, not a flight. There is nothing on screen yet
    // for the movement to give continuity to — it is the map arriving at where
    // it should have opened — and animating it meant loading a corridor of
    // tiles between the default centre and the fleet on the way past. Later
    // fits animate, because by then the viewer is watching a place and being
    // moved from it.
    const duration = hasFitOnce.current ? 700 : 0;
    if (
      fitToPoints(
        map.current,
        vehiclesWithCoords,
        { padding: 40, maxZoom: 12, singleZoom: 12, duration },
        // Ours, not the viewer's — otherwise this very call switches auto-fit off.
        APP_CAMERA_MOVE
      )
    ) {
      hasFitOnce.current = true;
    }
  }, [vehiclesWithCoords, isLoaded, map]);

  const handleResumeAutoFit = useCallback(() => {
    setAutoFitEnabled(true);
    setHasUserInteracted(false);
    fitToVehicles();
  }, [fitToVehicles]);

  // Hover, click and pan handlers belong to the instance, so they are attached
  // once it exists and dropped when a style change replaces it.
  useEffect(() => {
    const mapInstance = map.current;
    if (!mapInstance || !isLoaded) return;

    hasFitOnce.current = false;
    popup.current = new maplibregl.Popup({ offset: 15, closeButton: false });

    const cleanupInteractions = registerFleetMapInteractions({
      mapInstance,
      popupRef: popup,
      vehicleMapRef,
      onUserInteraction: handleUserInteraction,
      onSelectVehicle: (id: string) => onSelectRef.current?.(id),
    });

    return () => {
      cleanupInteractions();
      popup.current?.remove();
      popup.current = null;
    };
  }, [isLoaded, map, handleUserInteraction]);

  useEffect(() => {
    if (!map.current || !isLoaded) return;
    // The source is added on `load`, so it is here whenever `isLoaded` is; the
    // guard covers the moment a style swap has torn the old instance down and
    // the new one has not run `onLoad` yet.
    const source = map.current.getSource(SOURCE_ID) as maplibregl.GeoJSONSource | undefined;
    // A configured state can bring a colour no marker has worn yet; its icon
    // is drawn before the data that asks for it.
    ensureVehicleIcons(map.current, features.icons);
    if (source) source.setData(features.data);
    if (vehiclesWithCoords.length === 0) {
      hasFitOnce.current = false;
      return;
    }
    if (!autoFitEnabled) return;
    // Zooming to a selected vehicle puts the rest of the fleet out of frame,
    // which is exactly the condition below that triggers a re-fit — so without
    // this the view would snap back to the whole fleet on the next data tick.
    if (selectedId) return;
    if (!hasFitOnce.current || hasPointOutsideView(map.current, vehiclesWithCoords)) {
      fitToVehicles();
    }
  }, [features, vehiclesWithCoords, isLoaded, autoFitEnabled, fitToVehicles, selectedId, map]);

  // Fly to whatever the user picked — in the table, the side list or the map —
  // so the selection is visible without hunting for it. Only the id (and whether
  // it has arrived on the map — a `?vehicle=` pick comes before the fleet) is watched:
  // re-running it on every poll would yank a panned-away view back every few seconds.
  // The list is kept in a ref written by its own effect rather than during
  // render: a render React discards would otherwise leave its vehicles behind
  // in the ref. This effect is declared first, so within one commit it has
  // already run by the time the one below reads it.
  const flyTargetRef = useRef(vehiclesWithCoords);
  useEffect(() => {
    flyTargetRef.current = vehiclesWithCoords;
  }, [vehiclesWithCoords]);

  const hasTarget = vehiclesWithCoords.some((v) => v.id === selectedId);
  const holdRef = useRef(holdCamera);
  useEffect(() => {
    holdRef.current = holdCamera;
  }, [holdCamera]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: focusRequest re-focuses an unchanged selection after a deliberate tap.
  useEffect(() => {
    if (!map.current || !isLoaded || !selectedId || !hasTarget || holdRef.current) return;
    const vehicle = flyTargetRef.current.find((v) => v.id === selectedId);
    if (!vehicle) return;
    map.current.flyTo(
      {
        center: [vehicle.lng, vehicle.lat],
        zoom: 14,
        duration: 700,
        ...(bottomInset > 0 ? { offset: [0, -bottomInset / 2] as [number, number] } : {}),
      },
      // Picking a row is not panning the map: framing the fleet again once the
      // selection is dropped is still the right thing to do.
      APP_CAMERA_MOVE
    );
  }, [selectedId, isLoaded, map, hasTarget, bottomInset, focusRequest]);

  return {
    mapContainer,
    map,
    isLoaded,
    canFit,
    autoFitEnabled,
    hasUserInteracted,
    handleResumeAutoFit,
    vehiclesWithoutPosition,
  };
}
