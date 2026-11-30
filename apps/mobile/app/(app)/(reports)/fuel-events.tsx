import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FuelEventCard } from '@/components/fuel';
import { FilterChips, type FilterOption, ListPlaceholder, ScreenHeader } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { useFuelEvents, usePeriodOptions } from '@/hooks';
import { type Period, rangeFor } from '@/lib/range';
import { FlatList, RefreshControl, SafeArea, View } from '@/tw';
import { AnimatedView, FadeIn } from '@/tw/animated';
import type { FuelEventRow } from '@/types';

/**
 * Every fill and drain in the period.
 *
 * The filter is the direction rather than the vehicle: someone opening this
 * screen is almost always here because of a drain, and scanning for red among
 * refuellings is the work the filter should be doing for them.
 */

type Kind = 'all' | 'FUEL_DRAIN' | 'FUEL_FILL';

const KIND_KEYS = [
  { value: 'all', key: 'common.all' },
  { value: 'FUEL_DRAIN', key: 'fuel.drains' },
  { value: 'FUEL_FILL', key: 'fuel.fills' },
] as const satisfies ReadonlyArray<{ value: Kind; key: string }>;

export default function FuelEventsScreen() {
  const content = usePageContent();
  const router = useRouter();
  const { t } = useTranslation();
  const periodOptions = usePeriodOptions();
  const [period, setPeriod] = useState<Period>('week');
  const [kind, setKind] = useState<Kind>('all');

  const range = useMemo(() => rangeFor(period), [period]);

  const kinds = useMemo<ReadonlyArray<FilterOption<Kind>>>(
    () => KIND_KEYS.map(({ value, key }) => ({ value, label: t(key) })),
    [t]
  );

  const { data, isLoading, isFetching, refetch } = useFuelEvents({
    ...range,
    limit: 100,
    ...(kind === 'all' ? {} : { type: kind }),
  });

  const events = data?.data ?? [];
  const total = data?.pagination.total ?? 0;

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader
        title={t('fuel.fillsAndDrains')}
        subtitle={isLoading ? undefined : t('fuel.eventCount', { count: total })}
        onBack={() => router.back()}
      />

      <View className="gap-2 py-2">
        <FilterChips
          options={periodOptions}
          selected={period}
          onChange={setPeriod}
          label={t('fuel.period')}
        />
        <FilterChips
          options={kinds}
          selected={kind}
          onChange={setKind}
          label={t('fuel.filterDirection')}
        />
      </View>

      <FlatList
        data={events}
        keyExtractor={(item: FuelEventRow) => item.id}
        renderItem={({ item }: { item: FuelEventRow }) => (
          <AnimatedView entering={FadeIn.duration(180)}>
            <FuelEventCard event={item} />
          </AnimatedView>
        )}
        ListEmptyComponent={
          <ListPlaceholder
            isLoading={isLoading}
            message={kind === 'FUEL_DRAIN' ? t('fuel.noDrainsGood') : t('fuel.nothingInPeriod')}
          />
        }
        contentContainerStyle={content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={isFetching && !isLoading} onRefresh={refetch} />
        }
      />
    </SafeArea>
  );
}
