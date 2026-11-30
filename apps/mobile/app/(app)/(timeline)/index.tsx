import { useIsFocused } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  TimelineList,
  TypeFilterButton,
  TypeFilterSheet,
  useTypeFilter,
} from '@/components/timeline';
import { FilterChips, ScreenHeader } from '@/components/ui';
import { usePeriodOptions, useTimeline } from '@/hooks';
import { type Period, rangeFor } from '@/lib/range';
import { SafeArea, View } from '@/tw';

/**
 * What happened, in order.
 *
 * This tab was Trips, and a trip is one of twenty things a vehicle does. The
 * screen listed journeys and nothing else, so the speeding stretch inside one,
 * the refuel at the end of it and the two hours it then stood idle all lived
 * on other screens or on none — and the question people actually ask, "what
 * did this fleet do on Tuesday", could not be asked here at all.
 *
 * So: one feed, trips and events together, newest first and under the day they
 * happened on. Two controls above it — how far back, and which kinds — and
 * nothing else, because a timeline that needs configuring is a report.
 */

export default function TimelineScreen() {
  const { t } = useTranslation();
  const periodOptions = usePeriodOptions();
  const [period, setPeriod] = useState<Period>('today');
  const [isPickerOpen, setIsPickerOpen] = useState(false);
  const filter = useTypeFilter();

  // Native tabs mount every screen at launch, so without this the feed behind
  // a tab nobody had opened fetched a period of trips and events on startup.
  const isFocused = useIsFocused();

  const range = useMemo(() => rangeFor(period), [period]);
  const timeline = useTimeline({ ...range, selected: filter.selected, isEnabled: isFocused });

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader
        title={t('timeline.title')}
        subtitle={
          timeline.isLoading ? undefined : t('timeline.entry', { count: timeline.items.length })
        }
      />

      <View className="gap-2 py-2">
        <FilterChips
          options={periodOptions}
          selected={period}
          onChange={setPeriod}
          label={t('timeline.filterByPeriod')}
        />
        <TypeFilterButton selected={filter.selected} onPress={() => setIsPickerOpen(true)} />
      </View>

      <TimelineList
        items={timeline.items}
        isLoading={timeline.isLoading}
        isRefreshing={timeline.isFetching && !timeline.isLoading}
        onRefresh={timeline.refetch}
        emptyMessage={t('timeline.nothing')}
      />

      <TypeFilterSheet
        isOpen={isPickerOpen}
        selected={filter.selected}
        onToggle={filter.toggle}
        onToggleFamily={filter.toggleFamily}
        onClear={filter.clear}
        onClose={() => setIsPickerOpen(false)}
      />
    </SafeArea>
  );
}
