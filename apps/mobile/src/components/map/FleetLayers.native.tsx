import {
  type CircleLayerSpecification,
  GeoJSONSource,
  Images,
  Layer,
  type PressEventWithFeatures,
} from '@maplibre/maplibre-react-native';
import { getRouteColors } from '@routly/shared';
import { useCallback } from 'react';
import type { NativeSyntheticEvent } from 'react-native';
import { usePalette } from '@/design/usePalette';
import { VehicleStatusColors } from '@/lib/vehicle';
import type { FleetLayersProps } from './types';

/** Points north at 0°; the layer rotates it to each vehicle's course. */
const HEADING_ICON = require('../../../assets/images/heading.png');

/**
 * What the fleet map draws over the basemap: zones, the route, the vehicles
 * and their headings, bottom to top.
 *
 * The native half of `FleetLayers` — Metro picks this file on iOS and Android
 * and `FleetLayers.web.tsx` on web, so MapLibre's native-only bindings are an
 * ordinary typed import here and are never so much as resolved by the web
 * build. The same split `FleetMap` already uses.
 *
 * Written against MapLibre v11's one `Layer` with a style-spec `paint` and
 * `layout`, the same shape the web app hands maplibre-gl — v10's per-type
 * components took a camel-cased `style` object that matched nothing else in
 * the product. A press now arrives as a native event, with the features under
 * the finger on `nativeEvent`.
 */

const STATUS_COLOR: NonNullable<CircleLayerSpecification['paint']>['circle-color'] = [
  'match',
  ['get', 'status'],
  'moving',
  VehicleStatusColors.moving,
  'idle',
  VehicleStatusColors.idle,
  'parked',
  VehicleStatusColors.parked,
  VehicleStatusColors.offline,
];

/** The trip's line, and a casing against the ground — the web's route colours. */
const routeFor = (isDark: boolean) => {
  const { casing, traveled } = getRouteColors(isDark);
  return { casing, line: traveled };
};

type PressEvent = NativeSyntheticEvent<PressEventWithFeatures>;

const pressedId = (event: PressEvent): string | undefined => {
  const id = event.nativeEvent.features[0]?.properties?.id;
  return typeof id === 'string' ? id : undefined;
};

export function FleetLayers({
  vehicles,
  heading,
  track,
  zones,
  isDark,
  allVehicles,
  geofences,
  onVehiclePress,
  onGeofencePress,
}: FleetLayersProps) {
  const palette = usePalette();
  const route = routeFor(isDark);

  const handleZonePress = useCallback(
    (event: PressEvent) => {
      const id = pressedId(event);
      const zone = id ? geofences?.find((item) => item.id === id) : undefined;
      if (zone) onGeofencePress?.(zone);
    },
    [geofences, onGeofencePress]
  );

  const handleVehiclePress = useCallback(
    (event: PressEvent) => {
      // A vehicle sits over a zone; its press is the one that was meant.
      event.stopPropagation();
      const id = pressedId(event);
      const vehicle = id ? allVehicles.find((item) => item.id === id) : undefined;
      if (vehicle) onVehiclePress?.(vehicle);
    },
    [allVehicles, onVehiclePress]
  );

  return (
    <>
      {zones && (
        <GeoJSONSource id="zones" data={zones} onPress={handleZonePress}>
          {/* The basemap is deliberately pale, so a wash this light disappears
              into it; a zone has to be findable at a glance or the layer is
              not worth a button. */}
          <Layer
            type="fill"
            id="zone-fill"
            paint={{ 'fill-color': ['get', 'color'], 'fill-opacity': 0.2 }}
          />
          <Layer
            type="line"
            id="zone-outline"
            paint={{ 'line-color': ['get', 'color'], 'line-width': 2, 'line-opacity': 1 }}
          />
        </GeoJSONSource>
      )}

      {track && (
        <GeoJSONSource id="track" data={track}>
          {/* A casing in the opposite direction from the ground, so the route
              reads over roads, water and parks alike. */}
          <Layer
            type="line"
            id="track-casing"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{ 'line-color': route.casing, 'line-width': 7, 'line-opacity': 0.55 }}
          />
          <Layer
            type="line"
            id="track-line"
            layout={{ 'line-cap': 'round', 'line-join': 'round' }}
            paint={{ 'line-color': route.line, 'line-width': 4 }}
          />
        </GeoJSONSource>
      )}

      <Images images={{ heading: HEADING_ICON }} />

      <GeoJSONSource id="vehicles" data={vehicles} onPress={handleVehiclePress}>
        {/* A halo under the selected one, so it is findable at a glance rather
            than by comparing coordinates. */}
        <Layer
          type="circle"
          id="vehicle-selected"
          filter={['==', ['get', 'isSelected'], true]}
          paint={{
            'circle-radius': 22,
            'circle-color': STATUS_COLOR,
            'circle-opacity': 0.22,
          }}
        />
        <Layer
          type="circle"
          id="vehicle-markers"
          paint={{
            'circle-radius': ['case', ['get', 'isSelected'], 13, 10],
            'circle-color': STATUS_COLOR,
            // The card's colour, so the ring reads as the interface around the
            // marker rather than as a fifth hue: white on the pale map, the
            // dark card on the dark one.
            'circle-stroke-width': 2.5,
            'circle-stroke-color': palette.card,
          }}
        />
      </GeoJSONSource>

      {/* Which way it is going, for the ones that are. Aligned to the map
          rather than the screen, so the arrow keeps meaning a north-relative
          bearing if the map is rotated; drawn even where two collide, because
          two vehicles metres apart are a real thing. */}
      <GeoJSONSource id="vehicle-heading" data={heading}>
        <Layer
          type="symbol"
          id="vehicle-heading-arrow"
          layout={{
            'icon-image': 'heading',
            'icon-rotate': ['get', 'course'],
            'icon-rotation-alignment': 'map',
            'icon-size': 0.3,
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          }}
        />
      </GeoJSONSource>
    </>
  );
}
