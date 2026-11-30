import { useRouter } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { TripCard } from '@/components/trips';
import { ListPlaceholder, SectionLabel } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import type { TimelineItem } from '@/hooks/useTimeline';
import { useWholeFleet } from '@/hooks/useVehicles';
import { formatDate } from '@/lib/format';
import { FlatList, RefreshControl } from '@/tw';
import { AnimatedView, FadeIn } from '@/tw/animated';
import type { Trip } from '@/types';
import { EventRow } from './EventRow';

/**
 * The feed: trips and events in the order they happened, under the day they
 * happened on.
 *
 * The day headings are the whole reason this is not two lists. A period of a
 * month is six hundred rows of time-of-day, and without the date above them
 * the reader has to open one to find out which Tuesday they are looking at.
 * They are computed from the row before rather than from a sectioned list,
 * which keeps one flat array and one virtualised list underneath it.
 */

interface TimelineListProps {
  items: TimelineItem[];
  isLoading?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  emptyMessage: string;
  ListHeaderComponent?: React.ReactElement;
}

/** The local calendar day a moment falls on, as a value that can be compared. */
const dayOf = (at: number): string => {
  if (Number.isNaN(at)) return 'unknown';
  const date = new Date(at);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

export function TimelineList({
  items,
  isLoading,
  isRefreshing,
  onRefresh,
  emptyMessage,
  ListHeaderComponent,
}: TimelineListProps) {
  const content = usePageContent();
  const router = useRouter();
  const { t } = useTranslation();

  const fleet = useWholeFleet();
  const vehicles = useMemo(
    () => new Map(fleet.data?.data.map((vehicle) => [vehicle.id, vehicle])),
    [fleet.data]
  );

  const today = dayOf(Date.now());

  const handleTripPress = useCallback(
    (trip: Trip) => router.push(`/(app)/(timeline)/${trip.id}`),
    [router]
  );

  const renderItem = useCallback(
    ({ item, index }: { item: TimelineItem; index: number }) => {
      const day = dayOf(item.at);
      const isNewDay = index === 0 || dayOf(items[index - 1].at) !== day;

      return (
        <AnimatedView entering={FadeIn.duration(180)}>
          {isNewDay && (
            <SectionLabel className="mt-1">
              {day === today ? t('common.today') : formatDate(new Date(item.at))}
            </SectionLabel>
          )}
          {item.kind === 'trip' ? (
            <TripCard trip={item.trip} onPress={handleTripPress} />
          ) : (
            <EventRow event={item.event} vehicle={vehicles.get(item.event.vehicleId)} />
          )}
        </AnimatedView>
      );
    },
    [items, today, t, handleTripPress, vehicles]
  );

  return (
    <FlatList
      data={items}
      renderItem={renderItem}
      keyExtractor={(item: TimelineItem) => `${item.kind}:${item.id}`}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={<ListPlaceholder isLoading={isLoading} message={emptyMessage} />}
      contentContainerStyle={content}
      showsVerticalScrollIndicator={false}
      removeClippedSubviews
      initialNumToRender={8}
      maxToRenderPerBatch={8}
      windowSize={7}
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={isRefreshing || false} onRefresh={onRefresh} />
        ) : undefined
      }
    />
  );
}
