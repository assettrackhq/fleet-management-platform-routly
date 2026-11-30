import Ionicons from '@expo/vector-icons/Ionicons';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, PressableCard } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import { useUnitFormatters } from '@/hooks';
import { formatDuration, formatTime } from '@/lib/format';
import { vehicleCaption } from '@/lib/vehicle';
import { Text, View } from '@/tw';
import type { Trip, TripType } from '@/types';
import { TRIP_TYPE_KEYS } from '@/types';

/**
 * One trip in the list.
 *
 * The API classifies a trip as `BUSINESS` / `PERSONAL` / `COMMUTE` /
 * `UNCLASSIFIED` under `tripType`; this card read a lowercase `classification`
 * that does not exist, so every badge rendered blank. Addresses are plain
 * strings — `startAddress` and `endAddress` — filled in by geocoding, and often
 * not filled in at all.
 */

interface TripCardProps {
  trip: Trip;
  /** Given the trip so the caller's handler can stay one function. */
  onPress?: (trip: Trip) => void;
  showVehicle?: boolean;
}

const TRIP_TYPE_VARIANTS: Record<TripType, 'primary' | 'success' | 'warning' | 'default'> = {
  BUSINESS: 'primary',
  PERSONAL: 'success',
  COMMUTE: 'warning',
  UNCLASSIFIED: 'default',
};

function TripCardRow({ trip, onPress, showVehicle = true }: TripCardProps) {
  const palette = usePalette();
  const { t } = useTranslation();
  const { formatDistance } = useUnitFormatters();

  return (
    <PressableCard onPress={onPress && (() => onPress(trip))} className="mb-3">
      <View className="flex-row items-center justify-between mb-3">
        <View className="flex-row items-center">
          <View className="w-10 h-10 rounded-chip bg-surface-100 dark:bg-surface-800 items-center justify-center mr-3">
            <Ionicons name="navigate" size={20} color={palette.textSecondary} />
          </View>
          <View>
            <Text className="text-body font-semibold text-surface-900 dark:text-surface-100">
              {formatTime(trip.startTime)}
              {trip.endTime && ` – ${formatTime(trip.endTime)}`}
            </Text>
            {showVehicle && trip.vehicle && (
              <Text className="text-subhead text-surface-500 dark:text-surface-400">
                {vehicleCaption(trip.vehicle)}
              </Text>
            )}
          </View>
        </View>
        <Badge
          label={t(TRIP_TYPE_KEYS[trip.tripType])}
          variant={TRIP_TYPE_VARIANTS[trip.tripType]}
          size="sm"
        />
      </View>

      <View className="mb-3">
        <View className="flex-row items-start mb-2">
          <View className="w-5 items-center mr-2">
            <View className="w-2.5 h-2.5 rounded-full bg-success-500" />
            <View className="w-0.5 h-8 bg-surface-300 dark:bg-surface-700 my-1" />
          </View>
          <Text
            className="flex-1 text-subhead text-surface-700 dark:text-surface-300"
            numberOfLines={1}
          >
            {trip.startAddress || 'Start not geocoded'}
          </Text>
        </View>

        <View className="flex-row items-start">
          <View className="w-5 items-center mr-2">
            <View className="w-2.5 h-2.5 rounded-full bg-danger-500" />
          </View>
          <Text
            className="flex-1 text-subhead text-surface-700 dark:text-surface-300"
            numberOfLines={1}
          >
            {trip.endAddress || 'End not geocoded'}
          </Text>
        </View>
      </View>

      <View className="flex-row items-center pt-3 border-t border-surface-200 dark:border-surface-750">
        <View className="flex-row items-center mr-4">
          <Ionicons name="speedometer-outline" size={14} color={palette.textSecondary} />
          <Text className="ml-1 text-subhead text-surface-600 dark:text-surface-400">
            {formatDistance(trip.distance)}
          </Text>
        </View>

        <View className="flex-row items-center mr-4">
          <Ionicons name="time-outline" size={14} color={palette.textSecondary} />
          <Text className="ml-1 text-subhead text-surface-600 dark:text-surface-400">
            {formatDuration(trip.duration)}
          </Text>
        </View>

        {trip.expenseCount > 0 && (
          <View className="flex-row items-center">
            <Ionicons name="receipt-outline" size={14} color={palette.textSecondary} />
            <Text className="ml-1 text-subhead text-surface-600 dark:text-surface-400">
              {trip.expenseCount}
            </Text>
          </View>
        )}
      </View>
    </PressableCard>
  );
}

/**
 * Rows are the only thing in this app rendered by the dozen, so they are the
 * only thing worth memoising. Without it a keystroke in a search field
 * re-renders every visible card, none of whose data changed.
 */
export const TripCard = memo(TripCardRow);
