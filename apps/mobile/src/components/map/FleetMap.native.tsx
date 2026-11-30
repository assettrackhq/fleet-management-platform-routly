import { Camera, Map as MapView, NativeUserLocation } from '@maplibre/maplibre-react-native';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type LayoutChangeEvent, StyleSheet } from 'react-native';
import { hasFix } from '@/lib/vehicle';
import { useTheme } from '@/providers';
import { Pressable, Text, View } from '@/tw';
import { BASEMAP_GROUND } from './basemap';
import { FleetLayers } from './FleetLayers';
import { safeRegion } from './region';
import { geofencesToGeoJson, headingToGeoJson, trackToGeoJson, vehiclesToGeoJson } from './shapes';
import type { FleetMapProps } from './types';
import { useBasemapStyle } from './useBasemapStyle';
import { useMapCamera } from './useMapCamera';

/**
 * The fleet, on a map — the iOS and Android build.
 *
 * Metro picks this file over `FleetMap.tsx` on native, so MapLibre is an
 * ordinary typed import here and is never so much as resolved by the web
 * build, which has no native module to load and draws `WebMapFallback`
 * instead. That replaces a `require(...).default` inside a try block, which
 * had no types at all and so let v11's renamed components through the
 * compiler unnoticed.
 *
 * Positions are `lat`/`lon` and status is derived — the API sends no
 * `vehicle.status` and no `latitude`, which once filtered every vehicle out as
 * position-less and opened the map empty over Berlin.
 */
export function FleetMap({
  vehicles,
  selectedVehicleId,
  onVehiclePress,
  initialRegion,
  track,
  geofences,
  onGeofencePress,
  bottomInset,
  showsUserLocation,
  focusOn,
  isStatic,
}: FleetMapProps) {
  const { t } = useTranslation();
  const { isDark } = useTheme();
  const mapStyle = useBasemapStyle(isDark);

  const located = useMemo(
    () => vehicles.filter((vehicle) => hasFix(vehicle.lastPosition)),
    [vehicles]
  );
  const shapes = useMemo(
    () => ({
      vehicles: vehiclesToGeoJson(located, selectedVehicleId),
      heading: headingToGeoJson(located),
    }),
    [located, selectedVehicleId]
  );
  const trackLine = useMemo(() => trackToGeoJson(track), [track]);
  const zones = useMemo(
    () => (geofences?.length ? geofencesToGeoJson(geofences) : null),
    [geofences]
  );

  /**
   * MapLibre turns a zoom level into a camera altitude using the map view's
   * size, and a size of zero makes that arithmetic infinite — which it reports
   * by throwing from C++, aborting the process rather than returning an error
   * JavaScript could catch.
   *
   * Native tabs mount a screen before laying it out, so the camera was being
   * handed a position while the map was still zero by zero. What is held back
   * now is the camera's stop rather than the camera itself: the element mounts
   * straight away so that MapLibre attaches it to the map and applies whatever
   * it is given at its own first layout, and it is given nothing until this
   * container has a size.
   */
  const [isMeasured, setIsMeasured] = useState(false);
  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    if (width > 0 && height > 0) setIsMeasured(true);
  }, []);

  const { stop, fitToVehicles, frameOn } = useMapCamera(
    vehicles,
    located,
    selectedVehicleId,
    initialRegion && safeRegion(initialRegion),
    bottomInset,
    track
  );

  // A street-level look, which is what "where am I" wants.
  useEffect(() => {
    if (!focusOn) return;
    frameOn(focusOn.latitude, focusOn.longitude, 0.01);
  }, [focusOn, frameOn]);

  return (
    // A static map takes no touches at all. Turning its gestures off stops it
    // panning, but the native view still swallows the drag, so the page it sits
    // at the top of could not be scrolled from it.
    <View
      className="flex-1"
      style={{ backgroundColor: isDark ? BASEMAP_GROUND.dark : BASEMAP_GROUND.light }}
      onLayout={handleLayout}
      pointerEvents={isStatic ? 'none' : 'auto'}
    >
      {mapStyle !== null && (
        <MapView style={styles.map} mapStyle={mapStyle} logo={false} attribution={false}>
          {/* Every move is a bounds, and it arrives as props: see
              `useMapCamera` for why neither is a matter of taste. */}
          <Camera {...(isMeasured && stop ? stop : {})} />

          <FleetLayers
            vehicles={shapes.vehicles}
            heading={shapes.heading}
            track={trackLine}
            zones={zones}
            isDark={isDark}
            allVehicles={vehicles}
            geofences={geofences}
            onVehiclePress={onVehiclePress}
            onGeofencePress={onGeofencePress}
          />

          {/* The platform's own location puck — the dot every other map on the
              phone draws, which is the one people recognise. */}
          {showsUserLocation && <NativeUserLocation />}
        </MapView>
      )}

      {located.length > 1 && !isStatic && (
        <Pressable
          className="absolute bottom-4 right-4 min-h-[40px] justify-center rounded-full border border-surface-200 bg-white px-4 shadow-sm shadow-black/10 active:opacity-80 dark:border-surface-750 dark:bg-surface-850"
          onPress={fitToVehicles}
          hitSlop={4}
          accessibilityRole="button"
        >
          <Text className="text-subhead font-medium text-surface-900 dark:text-surface-100">
            {t('fleet.fitAll')}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
});
