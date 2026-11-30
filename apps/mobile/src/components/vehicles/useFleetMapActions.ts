import type BottomSheet from '@gorhom/bottom-sheet';
import { useRouter } from 'expo-router';
import { type RefObject, useCallback, useState } from 'react';
import { useUserLocation } from '@/hooks';
import type { Geofence, Vehicle } from '@/types';

type Coordinate = { latitude: number; longitude: number };

/**
 * What tapping the fleet map does: open a vehicle or a zone, or re-centre on
 * the reader. Every callback is stable, so the map is not handed new ones every
 * time a character is typed into the search field.
 */
export function useFleetMapActions(sheet: RefObject<BottomSheet | null>) {
  const router = useRouter();
  const location = useUserLocation();
  const [focusOn, setFocusOn] = useState<Coordinate | null>(null);

  // Tapping something on the map drops the sheet out of the way first, so what
  // was just tapped is not left underneath it.
  const openBelowSheet = useCallback(
    (href: Parameters<typeof router.push>[0]) => {
      sheet.current?.snapToIndex(0);
      router.push(href);
    },
    [router, sheet]
  );

  const handleVehiclePress = useCallback(
    (vehicle: Vehicle) => openBelowSheet(`/live/vehicle/${vehicle.id}`),
    [openBelowSheet]
  );

  const handleZonePress = useCallback(
    (zone: Pick<Geofence, 'id'>) => openBelowSheet(`/live/zone/${zone.id}`),
    [openBelowSheet]
  );

  const handleLocate = useCallback(async () => {
    const position = await location.request();
    if (!position) return;
    // A new object each time, so tapping again re-frames after panning away.
    setFocusOn({
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
    });
  }, [location]);

  return {
    focusOn,
    isLocationGranted: location.isGranted,
    handleVehiclePress,
    handleZonePress,
    handleLocate,
  };
}
