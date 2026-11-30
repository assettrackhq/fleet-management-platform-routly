import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ComponentBars } from '@/components/charts';
import { FleetScoreCard, FleetScoreCardSkeleton, RankRow } from '@/components/insights';
import {
  Card,
  FilterChips,
  LoadFailed,
  RowsSkeleton,
  ScreenHeader,
  Segmented,
  type SegmentOption,
} from '@/components/ui';
import { usePageContent } from '@/design/layout';
import {
  byFor,
  type Ranking,
  useDrivingRankingRows,
  useDrivingSummary,
  usePeriodOptions,
} from '@/hooks';
import { type Period, rangeFor } from '@/lib/range';
import { RefreshControl, SafeArea, ScrollView, Text, View } from '@/tw';
import type { DrivingCriterionShare } from '@/types';

/**
 * How the fleet is being driven.
 *
 * The ring is the answer and the bars are the reason — a score on its own
 * tells nobody what to change, and the biggest slice of the violation cost is
 * the only part of it anyone can act on, which is why the bars sort themselves
 * biggest first.
 *
 * The ranking is people or vehicles, because the same bad driving belongs to
 * both and which one matters depends on whether the next conversation is with
 * a driver or a workshop.
 */

export default function DrivingScreen() {
  const content = usePageContent();
  const router = useRouter();
  const { t } = useTranslation();
  const periodOptions = usePeriodOptions();
  const [period, setPeriod] = useState<Period>('week');
  const [ranking, setRanking] = useState<Ranking>('drivers');

  const range = useMemo(() => rangeFor(period), [period]);
  const params = useMemo(
    () => ({ from: range.from, to: range.to, by: byFor(ranking) }),
    [range.from, range.to, ranking]
  );

  const rankings = useMemo<ReadonlyArray<SegmentOption<Ranking>>>(
    () => [
      { value: 'drivers', label: t('fleet.drivers') },
      { value: 'vehicles', label: t('fleet.vehicles') },
    ],
    [t]
  );

  // One call carries the fleet, the trend, the criterion shares and the rows:
  // the grouping only decides how the rows are cut.
  const summary = useDrivingSummary(params);

  const fleet = summary.data?.fleet;
  const trend = summary.data?.trend;
  // Shares are fractions of the violation cost — drawn as percents, biggest
  // first. The criterion names arrive translated from the server.
  const bars = useMemo(
    () =>
      (summary.data?.criteria ?? []).map((criterion: DrivingCriterionShare) => ({
        key: criterion.slug,
        label: criterion.name,
        value: criterion.share * 100,
      })),
    [summary.data]
  );

  const rows = useDrivingRankingRows(summary.data, ranking);

  const isRefreshing = summary.isFetching && !summary.isLoading;

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader title={t('driving.title')} onBack={() => router.back()} />

      <View className="py-2">
        <FilterChips
          options={periodOptions}
          selected={period}
          onChange={setPeriod}
          label={t('driving.period')}
        />
      </View>

      <ScrollView
        className="flex-1"
        contentContainerStyle={content}
        refreshControl={
          <RefreshControl
            refreshing={isRefreshing}
            onRefresh={() => {
              void summary.refetch();
            }}
          />
        }
      >
        {summary.isLoading && <FleetScoreCardSkeleton />}

        {/* A failed load is its own state: it must never read as "Nothing scored". */}
        {summary.isError && !summary.data && (
          <LoadFailed
            message={t('driving.loadFailed')}
            onRetry={() => {
              void summary.refetch();
            }}
          />
        )}

        {fleet && <FleetScoreCard fleet={fleet} trend={trend} period={t(`periods.${period}`)} />}

        {bars.length > 0 && (
          <Card className="mb-4">
            <View className="mb-3 flex-row items-baseline justify-between">
              <Text className="text-callout font-semibold text-surface-900 dark:text-surface-100">
                {t('driving.costingPoints')}
              </Text>
            </View>
            <ComponentBars
              items={bars}
              order="desc"
              target={null}
              format={(value) => `${Math.round(value)}%`}
            />
          </Card>
        )}

        <View className="mb-3">
          <Segmented
            options={rankings}
            selected={ranking}
            onChange={setRanking}
            label={t('driving.rankBy')}
          />
        </View>

        {/* No ranking card under a failed load: an empty one reads as "nothing". */}
        <Card className={summary.isError && !summary.data ? 'hidden' : 'overflow-hidden p-0'}>
          {summary.isLoading ? (
            <RowsSkeleton count={4} />
          ) : rows.length === 0 ? (
            <View className="items-center py-8">
              <Text className="text-callout text-surface-500 dark:text-surface-400">
                {t('driving.nothingScored')}
              </Text>
            </View>
          ) : (
            rows.map((row, index) => (
              <RankRow
                key={row.id}
                position={index + 1}
                label={row.label}
                detail={row.detail}
                score={row.score}
                level={row.level}
                isLast={index === rows.length - 1}
                onPress={row.href ? () => router.push(row.href!) : undefined}
              />
            ))
          )}
        </Card>

        <Text className="mt-3 px-4 text-footnote text-surface-500 dark:text-surface-400">
          {t('driving.worstFirst')}
        </Text>
      </ScrollView>
    </SafeArea>
  );
}
