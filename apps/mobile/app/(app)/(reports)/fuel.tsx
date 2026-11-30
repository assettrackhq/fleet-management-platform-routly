import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BarSeries, dailySeries } from '@/components/charts';
import { FuelVehicleRow } from '@/components/fuel';
import { Metric, MetricGrid } from '@/components/insights';
import { Card, FilterChips, PressableCard, RowsSkeleton, ScreenHeader } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { usePalette } from '@/design/usePalette';
import { useFuelOverview, usePeriodOptions, useUnitFormatters } from '@/hooks';
import { formatCount } from '@/lib/format';
import * as haptics from '@/lib/haptics';
import { type Period, previousRangeFor, rangeFor } from '@/lib/range';
import { RefreshControl, SafeArea, ScrollView, Text, View } from '@/tw';

/**
 * Fuel across the fleet.
 *
 * Two queries over the same window: grouped by date for the shape of it, and
 * by vehicle for who. The fleet has no timeseries endpoint of its own — that
 * one takes a single vehicle — and grouping the overview by date is the same
 * numbers asked for a different way. A third asks the window before this one,
 * which is what every figure at the top is measured against.
 */
export default function FuelScreen() {
  const palette = usePalette();
  const content = usePageContent();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const periodOptions = usePeriodOptions();
  const [period, setPeriod] = useState<Period>('week');
  const { formatVolume, formatDistance } = useUnitFormatters();

  const range = useMemo(() => rangeFor(period), [period]);
  const before = useMemo(() => previousRangeFor(period), [period]);

  const byVehicle = useFuelOverview({ ...range, groupBy: 'vehicle' });
  const byDate = useFuelOverview({ ...range, groupBy: 'date' });
  const previous = useFuelOverview({ ...before, groupBy: 'vehicle' });

  const totals = byVehicle.data?.totals;
  const totalsBefore = previous.data?.totals;
  const currency = byVehicle.data?.currency ?? '';

  const rows = useMemo(
    () => [...(byVehicle.data?.rows ?? [])].sort((a, b) => b.fuelConsumed - a.fuelConsumed),
    [byVehicle.data]
  );

  const days = useMemo(
    () => dailySeries(byDate.data?.rows, range, i18n.language),
    [byDate.data, range, i18n.language]
  );

  const drains = (totals?.drainCount ?? 0) + (totals?.suddenDrainCount ?? 0);
  const isRefreshing = (byVehicle.isFetching || byDate.isFetching) && !byVehicle.isLoading;

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader title={t('insights.fuel')} onBack={() => router.back()} />

      <View className="py-2">
        <FilterChips
          options={periodOptions}
          selected={period}
          onChange={setPeriod}
          label={t('fuel.period')}
        />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              void byVehicle.refetch();
              void byDate.refetch();
              void previous.refetch();
            }}
          />
        }
      >
        <Card className="mb-4">
          <MetricGrid>
            <Metric
              label={t('fuel.consumed')}
              value={totals ? formatVolume(totals.fuelConsumed) : undefined}
              current={totals?.fuelConsumed}
              previous={totalsBefore?.fuelConsumed}
              isLoading={byVehicle.isLoading}
            />
            <Metric
              label={t('fuel.cost')}
              value={
                totals?.fuelCost != null ? `${formatCount(totals.fuelCost)} ${currency}` : undefined
              }
              current={totals?.fuelCost}
              previous={totalsBefore?.fuelCost}
              isLoading={byVehicle.isLoading}
            />
            <Metric
              label={t('fuel.average')}
              value={
                totals?.lPer100Km != null ? `${totals.lPer100Km.toFixed(1)} L/100km` : undefined
              }
              current={totals?.lPer100Km}
              previous={totalsBefore?.lPer100Km}
              isLoading={byVehicle.isLoading}
            />
            <Metric
              label={t('fuel.drains')}
              value={String(drains)}
              current={drains}
              previous={(totalsBefore?.drainCount ?? 0) + (totalsBefore?.suddenDrainCount ?? 0)}
              isAlarming={drains > 0}
              isLoading={byVehicle.isLoading}
            />
          </MetricGrid>

          <Text className="text-caption text-surface-500 dark:text-surface-400">
            {totals ? t('fuel.driven', { distance: formatDistance(totals.distance) }) : ''}
          </Text>
        </Card>

        {/* A window of one day is not a series; an empty chart card is worse
            than no chart card. */}
        {(byDate.isLoading || days.length > 1) && (
          <Card className="mb-4">
            <Text className="mb-2 text-callout font-semibold text-surface-900 dark:text-surface-100">
              {t('fuel.consumption')}
            </Text>
            <BarSeries data={days} format={formatVolume} isLoading={byDate.isLoading} />
          </Card>
        )}

        <View className="mb-3 flex-row items-center justify-between">
          <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
            {t('fuel.byVehicle')}
          </Text>
          <Text className="text-footnote text-surface-500 dark:text-surface-400">
            {rows.length}
          </Text>
        </View>

        <Card className="overflow-hidden p-0">
          {byVehicle.isLoading ? (
            <RowsSkeleton count={4} />
          ) : rows.length === 0 ? (
            <View className="items-center py-8">
              <Text className="text-callout text-surface-500 dark:text-surface-400">
                {t('fuel.nothingRecorded')}
              </Text>
            </View>
          ) : (
            rows.map((row, index) => (
              <FuelVehicleRow
                key={row.groupKey}
                row={row}
                isLast={index === rows.length - 1}
                onPress={
                  row.vehicleId ? () => router.push(`/live/vehicle/${row.vehicleId}`) : undefined
                }
              />
            ))
          )}
        </Card>

        <PressableCard
          className="mt-4 flex-row items-center"
          onPress={() => {
            haptics.selection();
            router.push('/fuel-events');
          }}
          accessibilityRole="button"
        >
          <View className="mr-3 h-9 w-9 items-center justify-center rounded-chip bg-surface-100 dark:bg-surface-800">
            <Ionicons name="list-outline" size={19} color={palette.textSecondary} />
          </View>
          <View className="flex-1">
            <Text className="text-body text-surface-900 dark:text-surface-100">
              {t('fuel.fillsAndDrains')}
            </Text>
            <Text className="text-footnote text-surface-500 dark:text-surface-400">
              {t('fuel.everyEvent')}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={palette.textFaint} />
        </PressableCard>
      </ScrollView>
    </SafeArea>
  );
}
