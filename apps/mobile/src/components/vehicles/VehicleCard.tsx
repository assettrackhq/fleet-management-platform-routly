import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { PressableCard } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import { formatRelativeTime } from '@/lib/format';
import { hasFix, vehicleCaption, vehicleStatus } from '@/lib/vehicle';
import { Text, View } from '@/tw';
import type { Vehicle } from '@/types';
import { VehicleStatusBadge } from './VehicleStatus';

/**
 * One vehicle in the fleet list.
 *
 * It must not read `licensePlate`, `make` or a `status` field, none of which
 * the API sends: every card would show a blank title and an "offline" badge.
 * A driver is one `name`, and a position is `lat`/`lon` with no address —
 * nothing reverse-geocodes yet, so coordinates are what there is to show.
 */

interface VehicleCardProps {
  vehicle: Vehicle;
  /** Given the vehicle so the caller's handler can stay one function. */
  onPress?: (vehicle: Vehicle) => void;
  showDriver?: boolean;
  showLocation?: boolean;
}

const coordinates = (lat: number, lon: number) => `${lat.toFixed(5)}, ${lon.toFixed(5)}`;

/**
 * `useTranslation` is here for the subscription, not for `t`: this card is
 * memoised and formats a time through `lib/format`, which reads the current
 * language at call time. Without a subscription the row keeps whatever
 * language it first rendered in when the stored choice arrives a moment later.
 */
function VehicleCardRow({
  vehicle,
  onPress,
  showDriver = true,
  showLocation = true,
}: VehicleCardProps) {
  const palette = usePalette();
  useTranslation();
  const status = vehicleStatus(vehicle);
  const position = vehicle.lastPosition;

  return (
    <PressableCard onPress={onPress && (() => onPress(vehicle))} className="mb-3">
      <View className="flex-row items-center justify-between mb-2">
        <View className="flex-row items-center flex-1">
          <View className="w-10 h-10 rounded-chip bg-surface-100 dark:bg-surface-800 items-center justify-center mr-3">
            <Ionicons name="car" size={20} color={palette.textSecondary} />
          </View>
          <View className="flex-1">
            <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
              {vehicle.name}
            </Text>
            <Text className="text-subhead text-surface-500 dark:text-surface-400">
              {vehicleCaption(vehicle, vehicle.name)}
            </Text>
          </View>
        </View>
        <VehicleStatusBadge status={status} assetClass={vehicle.assetClass} />
      </View>

      {showDriver && vehicle.driver && (
        <View className="flex-row items-center mb-2">
          <Ionicons
            name="person-outline"
            size={14}
            color={palette.textSecondary}
            style={{ marginRight: 6 }}
          />
          <Text className="text-subhead text-surface-600 dark:text-surface-400">
            {vehicle.driver.name}
          </Text>
        </View>
      )}

      {showLocation && hasFix(position) && (
        <View className="flex-row items-center">
          <Ionicons
            name="location-outline"
            size={14}
            color={palette.textSecondary}
            style={{ marginRight: 6 }}
          />
          <Text
            className="text-subhead text-surface-600 dark:text-surface-400 flex-1"
            numberOfLines={1}
          >
            {coordinates(position.lat, position.lon)}
          </Text>
          <Text className="text-caption text-surface-500 dark:text-surface-400 ml-2">
            {formatRelativeTime(position.timestamp)}
          </Text>
        </View>
      )}

      {status === 'moving' && position?.speed ? (
        <View className="flex-row items-center mt-2 pt-2 border-t border-surface-200 dark:border-surface-750">
          <Ionicons
            name="speedometer-outline"
            size={14}
            color={palette.success}
            style={{ marginRight: 6 }}
          />
          <Text className="text-subhead text-success-600 dark:text-success-400 font-medium">
            {Math.round(position.speed)} km/h
          </Text>
        </View>
      ) : null}
    </PressableCard>
  );
}

/**
 * Rows are the only thing in this app rendered by the dozen, so they are the
 * only thing worth memoising. Without it a keystroke in a search field
 * re-renders every visible card, none of whose data changed.
 */
export const VehicleCard = memo(VehicleCardRow);
