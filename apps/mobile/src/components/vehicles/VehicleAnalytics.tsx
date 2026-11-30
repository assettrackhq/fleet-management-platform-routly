import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { BarSeries, ScoreRing } from '@/components/charts';
import { Card } from '@/components/ui';
import { useEcoVehicles, useFuelTimeseries, useUnitFormatters } from '@/hooks';
import { rangeFor } from '@/lib/range';
import { Text, View } from '@/tw';
import { ecoLevelColor } from '@/types';

/**
 * Fuel and driving for one vehicle.
 *
 * These live on the vehicle rather than behind a separate path in Insights,
 * because that is what they are — properties of this vehicle, not a section of
 * the application. Somebody who has opened a truck to see where it is has
 * already navigated to the subject; making them go back out and in again
 * through an analytics tab to ask what it drinks is navigation for its own
 * sake.
 *
 * Both are quiet when there is nothing to say: a vehicle with no fuel sensor
 * and a vehicle that has not moved this week each render nothing rather than
 * an empty card explaining itself.
 */

interface VehicleAnalyticsProps {
  vehicleId: string;
}

export function VehicleAnalytics({ vehicleId }: VehicleAnalyticsProps) {
  const { t, i18n } = useTranslation();
  const { formatVolume } = useUnitFormatters();
  const range = useMemo(() => rangeFor('week'), []);

  const fuel = useFuelTimeseries({ vehicleId, ...range, bucket: 'day' });
  const eco = useEcoVehicles({ ...range, vehicleIds: [vehicleId] });

  // By id, not the first row: the API answers with the vehicles it was asked
  // about, and taking `[0]` showed another vehicle's score under this one's
  // name wherever the answer was not narrowed.
  const score = eco.data?.vehicles?.find((row) => row.vehicleId === vehicleId);
  const consumption = useMemo(
    () =>
      (fuel.data?.rows ?? []).map((row) => ({
        label: new Date(row.bucket).toLocaleDateString(i18n.language, { weekday: 'narrow' }),
        title: new Date(row.bucket).toLocaleDateString(i18n.language, {
          weekday: 'long',
          day: 'numeric',
          month: 'short',
        }),
        value: row.fuelConsumed,
      })),
    [fuel.data, i18n.language]
  );
  const consumed = useMemo(
    () => consumption.reduce((sum, point) => sum + point.value, 0),
    [consumption]
  );
  const hasFuel = consumption.some((point) => point.value > 0);

  if (!hasFuel && !score) return null;

  return (
    <>
      {hasFuel && (
        <Card className="mb-4">
          <View className="mb-1 flex-row items-baseline justify-between">
            <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
              {t('vehicle.fuel')}
            </Text>
            <Text className="text-subhead text-surface-500 dark:text-surface-400">
              {t('vehicle.fuelInDays', { amount: formatVolume(consumed) })}
            </Text>
          </View>
          <BarSeries data={consumption} format={formatVolume} height={84} />
        </Card>
      )}

      {score && (
        <Card className="mb-4 flex-row items-center">
          <ScoreRing score={score.avgEcoScore} color={ecoLevelColor(score.level)} size={72} />
          <View className="ml-4 flex-1">
            <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
              {t('vehicle.drivingScore')}
            </Text>
            <Text className="text-subhead text-surface-500 dark:text-surface-400">
              {t('vehicle.scoreOverDays', { level: score.level ?? t('common.notScored') })}
            </Text>
            <Text className="mt-1 text-footnote text-surface-500 dark:text-surface-400">
              {t('vehicle.harshSummary', {
                stops: score.totals.harshBrakeCount,
                starts: score.totals.harshAccelCount,
              })}
            </Text>
          </View>
        </Card>
      )}
    </>
  );
}
