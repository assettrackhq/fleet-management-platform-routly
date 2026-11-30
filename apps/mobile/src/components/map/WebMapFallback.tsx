import { useTranslation } from 'react-i18next';
import { statusColor, statusLabelKey, vehicleStatus } from '@/lib/vehicle';
import { Pressable, Text, View } from '@/tw';
import type { FleetMapProps } from './types';

/**
 * What the web build shows instead of a map.
 *
 * MapLibre's React Native bindings are native-only. Expo Web is a development
 * convenience here, not a shipping target, so the fleet is listed rather than
 * drawn.
 */

const SHOWN = 5;

export function WebMapFallback({ vehicles, onVehiclePress }: FleetMapProps) {
  const { t } = useTranslation();

  return (
    <View className="flex-1 items-center justify-center bg-surface-200 dark:bg-surface-850">
      <Text className="mb-1 text-callout font-semibold text-surface-900 dark:text-surface-100">
        {t('map.webTitle')}
      </Text>
      <Text className="px-8 text-center text-footnote text-surface-500 dark:text-surface-400">
        {t('map.webBody', { count: vehicles.length })}
      </Text>

      <View className="mt-4 max-h-48 w-full px-4">
        {vehicles.slice(0, SHOWN).map((vehicle) => {
          const status = vehicleStatus(vehicle);
          const label = t(statusLabelKey(status, vehicle.assetClass));
          return (
            <Pressable
              key={vehicle.id}
              className="mb-2 flex-row items-center rounded-card border border-surface-200 bg-white px-3 py-2 dark:border-surface-750 dark:bg-surface-850"
              onPress={() => onVehiclePress?.(vehicle)}
              accessibilityRole="button"
              accessibilityLabel={`${vehicle.name}, ${label}`}
            >
              <View
                className="mr-2 h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: statusColor(status) }}
              />
              <Text className="text-subhead text-surface-900 dark:text-surface-100">
                {vehicle.name}
              </Text>
              <Text className="ml-2 text-caption text-surface-500 dark:text-surface-400">
                {label}
              </Text>
            </Pressable>
          );
        })}
        {vehicles.length > SHOWN && (
          <Text className="text-center text-caption text-surface-500 dark:text-surface-400">
            {t('map.webMore', { count: vehicles.length - SHOWN })}
          </Text>
        )}
      </View>
    </View>
  );
}
