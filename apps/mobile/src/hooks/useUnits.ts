import { GAL_PER_LITER, MI_PER_KM } from '@routly/shared';
import { useMemo } from 'react';
import { formatQuantity } from '@/lib/format';
import { useSettingsStore } from '@/stores/settingsStore';

/**
 * Distances, volumes and speeds in the reader's own units.
 *
 * These lived as methods on the settings store, which made every screen that
 * formatted a number subscribe to the whole store — and put server-adjacent
 * formatting beside theme and language, where the architecture says only user
 * preferences belong. The units still come from the store; the arithmetic is
 * plain functions of them. The factors are `@routly/shared`, not literals the
 * web app once duplicated digit for digit.
 */

type DistanceUnit = 'km' | 'mi';
type VolumeUnit = 'L' | 'gal';

function formatDistance(km: number, unit: DistanceUnit): string {
  return unit === 'mi' ? `${formatQuantity(km * MI_PER_KM)} mi` : `${formatQuantity(km)} km`;
}

function formatVolume(liters: number, unit: VolumeUnit): string {
  return unit === 'gal'
    ? `${formatQuantity(liters * GAL_PER_LITER)} gal`
    : `${formatQuantity(liters)} L`;
}

function formatSpeed(kmh: number, distanceUnit: DistanceUnit): string {
  if (distanceUnit === 'mi') {
    return `${(kmh * MI_PER_KM).toFixed(0)} mph`;
  }
  return `${kmh.toFixed(0)} km/h`;
}

export function useUnitFormatters() {
  const distanceUnit = useSettingsStore((state) => state.distanceUnit);
  const volumeUnit = useSettingsStore((state) => state.volumeUnit);

  return useMemo(
    () => ({
      distanceUnit,
      volumeUnit,
      formatDistance: (km: number) => formatDistance(km, distanceUnit),
      formatVolume: (liters: number) => formatVolume(liters, volumeUnit),
      formatSpeed: (kmh: number) => formatSpeed(kmh, distanceUnit),
    }),
    [distanceUnit, volumeUnit]
  );
}
