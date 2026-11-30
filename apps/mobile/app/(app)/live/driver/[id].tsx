import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ScoreRing } from '@/components/charts';
import { DriverContactRow, DriverLicenceCard } from '@/components/drivers';
import { TripCard } from '@/components/trips';
import { Button, Card, CardSkeletonList, ScreenHeader, StatRow, StatTile } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import { useDriver, useEcoDrivers, useTrips, useUnitFormatters } from '@/hooks';
import { formatDuration } from '@/lib/format';
import { rangeFor } from '@/lib/range';
import { vehicleCaption } from '@/lib/vehicle';
import { SafeArea, ScrollView, Text, View } from '@/tw';
import { ecoLevelColor } from '@/types';

/**
 * One driver.
 *
 * The reason this screen exists on a phone and not just on the web is the row
 * of buttons near the top: a fleet manager looking a driver up away from their
 * desk is, almost always, about to contact them. Everything below is what you
 * want to know before that call connects — what they are in, how they have
 * been driving, where they have been.
 */
export default function DriverDetailScreen() {
  const palette = usePalette();
  const content = usePageContent();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { formatDistance } = useUnitFormatters();

  const range = useMemo(() => rangeFor('week'), []);

  const { data: driver, isLoading } = useDriver(id!);
  const eco = useEcoDrivers({ ...range, driverIds: id ? [id] : undefined });
  const trips = useTrips({ driverId: id, limit: 5, ...range });

  const score = eco.data?.drivers?.[0];
  // Three counts that all mean "driven roughly"; one figure is what fits.
  const harshEvents = score
    ? score.totals.harshAccelCount + score.totals.harshBrakeCount + score.totals.harshCornerCount
    : 0;
  const vehicle = driver?.vehicles?.[0];
  const recentTrips = trips.data?.data ?? [];

  if (isLoading || !driver) {
    return (
      <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
        <ScreenHeader title={t('driver.title')} onBack={() => router.back()} />
        <View className="px-4">
          <CardSkeletonList count={3} lines={2} />
        </View>
      </SafeArea>
    );
  }

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader
        title={driver.name}
        subtitle={vehicle ? vehicleCaption(vehicle) : t('fleet.noVehicleAssigned')}
        onBack={() => router.back()}
      />

      <ScrollView className="flex-1" contentContainerStyle={content}>
        <DriverContactRow driver={driver} />

        {vehicle && (
          <Card className="mb-4 flex-row items-center">
            <View className="mr-3 h-10 w-10 items-center justify-center rounded-chip bg-surface-100 dark:bg-surface-800">
              <Ionicons name="car" size={20} color={palette.textSecondary} />
            </View>
            <View className="flex-1">
              <Text className="text-body text-surface-900 dark:text-surface-100">
                {vehicle.name}
              </Text>
              <Text className="text-footnote text-surface-500 dark:text-surface-400">
                {vehicle.plateNumber}
              </Text>
            </View>
            <Button
              title={t('driver.open')}
              variant="ghost"
              size="sm"
              onPress={() => router.push(`/live/vehicle/${vehicle.id}`)}
            />
          </Card>
        )}

        {score && (
          <Card className="mb-4 items-center">
            <Text className="mb-3 self-start text-callout font-semibold text-surface-900 dark:text-surface-100">
              {t('driver.drivingLast7')}
            </Text>
            <ScoreRing
              score={score.avgEcoScore}
              color={ecoLevelColor(score.level)}
              caption={score.level ?? t('common.notScored')}
            />
            <StatRow className="mt-3 w-full">
              <StatTile
                icon="navigate-outline"
                label={t('vehicle.distance')}
                value={formatDistance(score.totals.distanceKm)}
              />
              <StatTile
                icon="car-outline"
                label={t('vehicle.trips')}
                value={String(score.tripCount)}
              />
              <StatTile
                icon="time-outline"
                label={t('driver.driving')}
                value={formatDuration(score.totals.durationSec)}
              />
              <StatTile
                icon="alert-circle-outline"
                label={t('driver.harshEvents')}
                value={String(harshEvents)}
                highlight={harshEvents > 0}
              />
            </StatRow>
          </Card>
        )}

        {recentTrips.length > 0 && (
          <View>
            <Text className="mb-3 text-callout font-semibold text-surface-900 dark:text-surface-100">
              {t('driver.recentTrips')}
            </Text>
            {recentTrips.map((trip) => (
              <TripCard
                key={trip.id}
                trip={trip}
                onPress={() => router.push(`/(app)/(timeline)/${trip.id}`)}
              />
            ))}
          </View>
        )}

        <DriverLicenceCard driver={driver} />
      </ScrollView>
    </SafeArea>
  );
}
