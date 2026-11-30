import type {
  GeoJSONSource,
  Map as MaplibreMap,
  MapMouseEvent,
  MapMovementEvent,
  Popup,
} from 'maplibre-gl';
import type { MutableRefObject } from 'react';
import { isUserCameraMove } from '@/components/map/cameraMoves';
import { createVehicleTooltip } from '@/components/map/vehiclePopup';
import type { VehicleRow } from '@/lib/transformers';
import { CLUSTER_LAYER_ID, LABEL_LAYER_ID, SOURCE_ID, UNCLUSTERED_LAYER_ID } from './constants';

interface MapInteractionOptions {
  mapInstance: MaplibreMap;
  popupRef: MutableRefObject<Popup | null>;
  vehicleMapRef: MutableRefObject<Map<string, VehicleRow>>;
  onUserInteraction: () => void;
  /** Clicking a vehicle selects it, so the map, the list and the panel agree. */
  onSelectVehicle?: (id: string) => void;
}

export function registerFleetMapInteractions({
  mapInstance,
  popupRef,
  vehicleMapRef,
  onUserInteraction,
  onSelectVehicle,
}: MapInteractionOptions) {
  const handleClusterClick = async (e: MapMouseEvent) => {
    const features = mapInstance.queryRenderedFeatures(e.point, { layers: [CLUSTER_LAYER_ID] });
    if (!features.length) return;
    const clusterId = features[0].properties?.cluster_id;
    const source = mapInstance.getSource(SOURCE_ID) as GeoJSONSource;
    try {
      const zoom = await source.getClusterExpansionZoom(clusterId);
      const geometry = features[0].geometry;
      if (geometry.type === 'Point') {
        mapInstance.easeTo({ center: geometry.coordinates as [number, number], zoom });
      }
    } catch {
      // Ignore
    }
  };

  const handleUnclusteredClick = (e: MapMouseEvent) => {
    const features = mapInstance.queryRenderedFeatures(e.point, {
      layers: [UNCLUSTERED_LAYER_ID, LABEL_LAYER_ID],
    });
    if (!features.length || !popupRef.current) return;
    const props = features[0].properties;
    if (!props) return;
    // A click opens the unit panel beside the map; the readings live there,
    // so the click does not open a card.
    onSelectVehicle?.(String(props.id));
    popupRef.current.remove();
  };

  // Clicking empty map dismisses the popup — otherwise it sits there pointing at
  // a vehicle the user has already moved on from.
  const handleBackgroundClick = (e: MapMouseEvent) => {
    const hits = mapInstance.queryRenderedFeatures(e.point, {
      layers: [UNCLUSTERED_LAYER_ID, LABEL_LAYER_ID, CLUSTER_LAYER_ID],
    });
    if (hits.length === 0) popupRef.current?.remove();
  };

  const handleClusterMouseEnter = () => {
    mapInstance.getCanvas().style.cursor = 'pointer';
  };
  const handleClusterMouseLeave = () => {
    mapInstance.getCanvas().style.cursor = '';
  };
  const handleUnclusteredMouseEnter = (e: MapMouseEvent) => {
    mapInstance.getCanvas().style.cursor = 'pointer';
    if (!popupRef.current) return;
    const features = mapInstance.queryRenderedFeatures(e.point, {
      layers: [UNCLUSTERED_LAYER_ID, LABEL_LAYER_ID],
    });
    const props = features[0]?.properties;
    const geometry = features[0]?.geometry;
    if (!props || !geometry || geometry.type !== 'Point') return;
    const vehicle = vehicleMapRef.current.get(props.id);
    if (!vehicle) return;
    popupRef.current
      .setLngLat(geometry.coordinates as [number, number])
      .setDOMContent(createVehicleTooltip(vehicle))
      .addTo(mapInstance);
  };
  const handleUnclusteredMouseLeave = () => {
    mapInstance.getCanvas().style.cursor = '';
    popupRef.current?.remove();
  };

  // A camera event alone does not mean the viewer moved the map: the auto-fit
  // and the fly-to that follows a selection raise the same ones. Taking every
  // `zoomstart` for a gesture turned auto-fit off during the map's own opening
  // fit, so it never framed the fleet again and offered "Fit to fleet" from the
  // first second.
  const handleCameraStart = (event: MapMovementEvent) => {
    if (isUserCameraMove(event)) onUserInteraction();
  };

  mapInstance.on('dragstart', handleCameraStart);
  mapInstance.on('zoomstart', handleCameraStart);
  mapInstance.on('rotatestart', handleCameraStart);
  mapInstance.on('pitchstart', handleCameraStart);
  mapInstance.on('click', handleBackgroundClick);
  mapInstance.on('click', CLUSTER_LAYER_ID, handleClusterClick);
  mapInstance.on('click', UNCLUSTERED_LAYER_ID, handleUnclusteredClick);
  mapInstance.on('click', LABEL_LAYER_ID, handleUnclusteredClick);
  mapInstance.on('mouseenter', CLUSTER_LAYER_ID, handleClusterMouseEnter);
  mapInstance.on('mouseleave', CLUSTER_LAYER_ID, handleClusterMouseLeave);
  mapInstance.on('mouseenter', UNCLUSTERED_LAYER_ID, handleUnclusteredMouseEnter);
  mapInstance.on('mouseleave', UNCLUSTERED_LAYER_ID, handleUnclusteredMouseLeave);

  return () => {
    mapInstance.off('dragstart', handleCameraStart);
    mapInstance.off('zoomstart', handleCameraStart);
    mapInstance.off('rotatestart', handleCameraStart);
    mapInstance.off('pitchstart', handleCameraStart);
    mapInstance.off('click', handleBackgroundClick);
    mapInstance.off('click', CLUSTER_LAYER_ID, handleClusterClick);
    mapInstance.off('click', UNCLUSTERED_LAYER_ID, handleUnclusteredClick);
    mapInstance.off('click', LABEL_LAYER_ID, handleUnclusteredClick);
    mapInstance.off('mouseenter', CLUSTER_LAYER_ID, handleClusterMouseEnter);
    mapInstance.off('mouseleave', CLUSTER_LAYER_ID, handleClusterMouseLeave);
    mapInstance.off('mouseenter', UNCLUSTERED_LAYER_ID, handleUnclusteredMouseEnter);
    mapInstance.off('mouseleave', UNCLUSTERED_LAYER_ID, handleUnclusteredMouseLeave);
  };
}
