import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Badge, Card } from '@/components/ui';
import { usePalette } from '@/design/usePalette';
import { formatDate, formatTime } from '@/lib/format';
import { vehicleCaption } from '@/lib/vehicle';
import { Pressable, Text, View } from '@/tw';
import type { TripDetail, TripType } from '@/types';
import { TRIP_TYPE_KEYS } from '@/types';

/**
 * A trip's route, in words: when, which vehicle, who drove, from where to where.
 *
 * Addresses come from geocoding, which runs after the fact and does not always
 * succeed — saying so is better than a blank line.
 */

const TYPE_VARIANTS: Record<TripType, 'primary' | 'success' | 'warning' | 'default'> = {
  BUSINESS: 'primary',
  PERSONAL: 'success',
  COMMUTE: 'warning',
  UNCLASSIFIED: 'default',
};

interface TripRouteCardProps {
  trip: TripDetail;
  onClassify: () => void;
}

export function TripRouteCard({ trip, onClassify }: TripRouteCardProps) {
  const { t } = useTranslation();
  return (
    <Card className="mb-4">
      <View className="mb-4 flex-row items-center justify-between">
        <View>
          <Text className="text-headline font-semibold text-surface-900 dark:text-surface-100">
            {formatDate(trip.startTime)}
          </Text>
          <Text className="text-subhead text-surface-500 dark:text-surface-400">
            {formatTime(trip.startTime)}
            {trip.endTime && ` – ${formatTime(trip.endTime)}`}
          </Text>
        </View>
        <Pressable onPress={onClassify} accessibilityRole="button">
          <Badge label={t(TRIP_TYPE_KEYS[trip.tripType])} variant={TYPE_VARIANTS[trip.tripType]} />
        </Pressable>
      </View>

      {trip.vehicle && <Row icon="car-outline" text={vehicleCaption(trip.vehicle)} />}
      {trip.driver && <Row icon="person-outline" text={trip.driver.name} />}

      <View className="mb-1">
        <View className="mb-3 flex-row items-start">
          <View className="mr-3 w-6 items-center">
            <View className="h-3 w-3 rounded-full bg-success-500" />
            <View className="my-1 h-12 w-0.5 bg-surface-300 dark:bg-surface-700" />
          </View>
          <Endpoint
            label={t('trips.start')}
            address={trip.startAddress}
            time={formatTime(trip.startTime)}
          />
        </View>

        <View className="flex-row items-start">
          <View className="mr-3 w-6 items-center">
            <View className="h-3 w-3 rounded-full bg-danger-500" />
          </View>
          <Endpoint
            label={t('trips.end')}
            address={trip.endAddress}
            time={formatTime(trip.endTime)}
          />
        </View>
      </View>
    </Card>
  );
}

function Row({ icon, text }: { icon: keyof typeof Ionicons.glyphMap; text: string }) {
  const palette = usePalette();
  return (
    <View className="mb-3 flex-row items-center border-b border-surface-200 pb-3 dark:border-surface-750">
      <Ionicons name={icon} size={16} color={palette.textSecondary} />
      <Text className="ml-2 text-subhead text-surface-600 dark:text-surface-400">{text}</Text>
    </View>
  );
}

function Endpoint({
  label,
  address,
  time,
}: {
  label: string;
  address?: string | null;
  time: string;
}) {
  const { t } = useTranslation();
  return (
    <View className="flex-1">
      <Text className="mb-0.5 text-caption text-surface-500 dark:text-surface-400">{label}</Text>
      <Text className="text-subhead text-surface-900 dark:text-surface-100">
        {address || t('trips.notGeocoded')}
      </Text>
      <Text className="mt-0.5 text-caption text-surface-500 dark:text-surface-400">{time}</Text>
    </View>
  );
}
