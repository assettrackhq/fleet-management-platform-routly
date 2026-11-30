import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { EventCard } from '@/components/events';
import { VehicleMaintenanceSection } from '@/components/maintenance';
import { FleetMap } from '@/components/map/FleetMap';
import { Card, CardSkeletonList, ScreenHeader, StatRow, StatTile } from '@/components/ui';
import { VehicleAnalytics, VehicleSummaryCard } from '@/components/vehicles';
import { usePageContent } from '@/design/layout';
import { useUnitFormatters, useVehicle, useVehicleEvents, useVehicleTodayTrack } from '@/hooks';
import { hasFix, statusLabelKey, vehicleStatus } from '@/lib/vehicle';
import { Pressable, RefreshControl, SafeArea, ScrollView, Text, View } from '@/tw';

/**
 * One vehicle: where it is, what it did today, what it reported.
 *
 * The map has no show/hide control: it is the head of a scrolling screen and
 * leaves on its own when the reader scrolls past it, so such a control would
 * have nothing to do.
 */

export default function VehicleDetailScreen() {
  const content = usePageContent('flush');
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const { formatDistance, formatSpeed } = useUnitFormatters();

  const { data: vehicle, isLoading, refetch: refetchVehicle } = useVehicle(id!);
  const { data: track, refetch: refetchTrack } = useVehicleTodayTrack(id!);
  const { data: eventsData, refetch: refetchEvents } = useVehicleEvents(id!, { limit: 5 });

  const events = eventsData?.data ?? [];

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    await Promise.all([refetchVehicle(), refetchTrack(), refetchEvents()]);
    setIsRefreshing(false);
  }, [refetchVehicle, refetchTrack, refetchEvents]);

  const position = vehicle?.lastPosition;
  const stats = vehicle?.todayStats;

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader
        title={vehicle?.name ?? t('vehicle.title')}
        subtitle={
          vehicle ? t(statusLabelKey(vehicleStatus(vehicle), vehicle.assetClass)) : undefined
        }
        onBack={() => router.back()}
      />

      {isLoading || !vehicle ? (
        <View className="px-4">
          <CardSkeletonList count={3} lines={3} />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerStyle={content}
          refreshControl={<RefreshControl refreshing={isRefreshing} onRefresh={handleRefresh} />}
        >
          {hasFix(position) && (
            <View className="mx-4 mb-4 h-60 overflow-hidden rounded-card">
              <FleetMap
                isStatic
                vehicles={[vehicle]}
                selectedVehicleId={vehicle.id}
                track={track?.points}
                initialRegion={{ latitude: position.lat, longitude: position.lon, zoom: 14 }}
              />
            </View>
          )}

          <View className="px-4">
            <VehicleSummaryCard vehicle={vehicle} formatSpeed={formatSpeed} />

            <Card className="mb-4">
              <Text className="mb-3 text-callout font-semibold text-surface-900 dark:text-surface-100">
                {t('vehicle.today')}
              </Text>
              <StatRow>
                <StatTile
                  icon="speedometer-outline"
                  label={t('vehicle.distance')}
                  value={stats ? formatDistance(stats.distance) : t('common.notAvailable')}
                />
                <StatTile
                  icon="car-outline"
                  label={t('vehicle.trips')}
                  value={stats?.trips?.toString() ?? t('common.notAvailable')}
                />
                <StatTile
                  icon="time-outline"
                  label={t('vehicle.idling')}
                  value={stats ? `${stats.idleMinutes} min` : t('common.notAvailable')}
                />
                <StatTile
                  icon="alert-circle-outline"
                  label={t('vehicle.speeding')}
                  value={stats?.speedingCount?.toString() ?? t('common.notAvailable')}
                  highlight={(stats?.speedingCount ?? 0) > 0}
                />
              </StatRow>
            </Card>

            <VehicleAnalytics vehicleId={vehicle.id} />

            <VehicleMaintenanceSection vehicleId={vehicle.id} />

            {events.length > 0 && (
              <View>
                <View className="mb-3 flex-row items-center justify-between">
                  <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
                    {t('vehicle.recentEvents')}
                  </Text>
                  <Pressable
                    className="min-h-[44px] justify-center py-2 active:opacity-60"
                    onPress={() => router.push('/live/alerts')}
                    accessibilityRole="button"
                  >
                    <Text className="text-subhead text-primary-600 dark:text-primary-400">
                      {t('vehicle.viewAll')}
                    </Text>
                  </Pressable>
                </View>
                {events.slice(0, 3).map((event) => (
                  <EventCard key={event.id} event={event} showVehicle={false} />
                ))}
              </View>
            )}
          </View>
        </ScrollView>
      )}
    </SafeArea>
  );
}
