import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FleetMap } from '@/components/map/FleetMap';
import { TripRouteCard } from '@/components/trips';
import {
  ActionSheet,
  Card,
  CardSkeletonList,
  ScreenHeader,
  StatRow,
  StatTile,
} from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { useTrip, useUnitFormatters, useUpdateTrip } from '@/hooks';
import { formatDate, formatDuration } from '@/lib/format';
import * as haptics from '@/lib/haptics';
import { RefreshControl, SafeArea, ScrollView, Text, View } from '@/tw';
import type { TripType } from '@/types';
import { TRIP_TYPE_KEYS } from '@/types';

/**
 * One trip.
 *
 * Classifying opens a real sheet rather than a hand-built overlay, so the
 * gesture that closes every other sheet on the phone closes this one too.
 */

const TRIP_TYPE_VALUES = ['BUSINESS', 'PERSONAL', 'COMMUTE', 'UNCLASSIFIED'] as const;

const TRIP_TYPE_HINTS = {
  BUSINESS: 'trips.typeHints.business',
  PERSONAL: 'trips.typeHints.personal',
  COMMUTE: 'trips.typeHints.commute',
  UNCLASSIFIED: 'trips.typeHints.unclassified',
} as const satisfies Record<TripType, string>;

export default function TripDetailScreen() {
  const content = usePageContent('flush');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isPickerShown, setIsPickerShown] = useState(false);

  const { formatDistance, formatSpeed } = useUnitFormatters();
  const { data: trip, isLoading, refetch } = useTrip(id!);
  const { mutate: updateTrip, isPending: isUpdating } = useUpdateTrip();

  const typeOptions = useMemo(
    () =>
      TRIP_TYPE_VALUES.map((value) => ({
        value,
        label: t(TRIP_TYPE_KEYS[value]),
        description: t(TRIP_TYPE_HINTS[value]),
      })),
    [t]
  );

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await refetch();
    setIsRefreshing(false);
  }, [refetch]);

  const handleTypeChange = useCallback(
    (tripType: TripType) => {
      updateTrip(
        { id: id!, data: { tripType } },
        {
          onSuccess: () => {
            haptics.success();
            setIsPickerShown(false);
          },
          onError: () => haptics.error(),
        }
      );
    },
    [id, updateTrip]
  );

  const start = useMemo(() => trip?.track?.[0], [trip]);

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader
        title={t('trips.detail')}
        subtitle={trip ? formatDate(trip.startTime) : undefined}
        onBack={() => router.back()}
      />

      {isLoading || !trip ? (
        <View className="px-4">
          <CardSkeletonList count={3} lines={3} />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={content}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        >
          {start && (
            <View className="mx-4 mb-4 h-64 overflow-hidden rounded-card">
              <FleetMap
                isStatic
                vehicles={[]}
                track={trip.track}
                initialRegion={{ latitude: start.lat, longitude: start.lon, zoom: 12 }}
              />
            </View>
          )}

          <View className="px-4">
            <TripRouteCard trip={trip} onClassify={() => setIsPickerShown(true)} />

            <Card className="mb-4">
              <Text className="mb-3 text-callout font-semibold text-surface-900 dark:text-surface-100">
                {t('trips.statistics')}
              </Text>
              <StatRow>
                <StatTile
                  icon="speedometer-outline"
                  label={t('vehicle.distance')}
                  value={formatDistance(trip.distance)}
                />
                <StatTile
                  icon="time-outline"
                  label={t('trips.duration')}
                  value={formatDuration(trip.duration)}
                />
                <StatTile
                  icon="trending-up-outline"
                  label={t('trips.avgSpeed')}
                  value={formatSpeed(trip.avgSpeed)}
                />
                <StatTile
                  icon="flash-outline"
                  label={t('trips.maxSpeed')}
                  value={formatSpeed(trip.maxSpeed)}
                />
              </StatRow>
            </Card>

            {trip.expenses.length > 0 && (
              <Card>
                <Text className="mb-3 text-callout font-semibold text-surface-900 dark:text-surface-100">
                  {t('trips.expenses')}
                </Text>
                {trip.expenses.map((expense) => (
                  <View
                    key={expense.id}
                    className="flex-row items-center justify-between border-b border-surface-200 py-2 dark:border-surface-750"
                  >
                    <Text className="text-subhead text-surface-700 dark:text-surface-300">
                      {expense.description || expense.type}
                    </Text>
                    <Text className="text-subhead font-medium text-surface-900 dark:text-surface-100">
                      {expense.amount.toFixed(2)} {expense.currency}
                    </Text>
                  </View>
                ))}
                <View className="mt-3 flex-row items-center justify-between">
                  <Text className="text-subhead text-surface-500 dark:text-surface-400">
                    {t('trips.total')}
                  </Text>
                  <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
                    {trip.totalExpenses.toFixed(2)}
                  </Text>
                </View>
              </Card>
            )}
          </View>
        </ScrollView>
      )}

      <ActionSheet
        isOpen={isPickerShown}
        title={t('trips.classify')}
        options={typeOptions}
        selected={trip?.tripType}
        isSaving={isUpdating}
        onSelect={handleTypeChange}
        onClose={() => setIsPickerShown(false)}
      />
    </SafeArea>
  );
}
