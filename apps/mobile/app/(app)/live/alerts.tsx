import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NotificationList } from '@/components/notifications/NotificationList';
import { FilterChips, type FilterOption, ScreenHeader } from '@/components/ui';
import { useMarkAllAsRead, useMarkAsRead, useNotifications, useUnreadCount } from '@/hooks';
import * as haptics from '@/lib/haptics';
import { Pressable, SafeArea, Text, View } from '@/tw';
import type { AppNotification, NotificationSeverity } from '@/types';

/**
 * Alerts.
 *
 * Each filter is a real API query, which is what it always claimed to be and
 * for a while was not.
 */

type Filter = 'all' | 'unread' | NotificationSeverity;

const FILTER_KEYS = [
  { value: 'all', key: 'common.all' },
  { value: 'unread', key: 'alerts.unreadFilter' },
  { value: 'CRITICAL', key: 'alerts.critical' },
  { value: 'WARNING', key: 'alerts.warning' },
  { value: 'INFO', key: 'alerts.info' },
] as const satisfies ReadonlyArray<{ value: Filter; key: string }>;

function paramsFor(filter: Filter) {
  if (filter === 'all') return undefined;
  if (filter === 'unread') return { isRead: false };
  return { severity: filter };
}

export default function AlertsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');

  const filters = useMemo<ReadonlyArray<FilterOption<Filter>>>(
    () => FILTER_KEYS.map(({ value, key }) => ({ value, label: t(key) })),
    [t]
  );

  const { data: unreadData } = useUnreadCount();
  const { mutate: markAllAsRead, isPending: isMarkingAll } = useMarkAllAsRead();
  const { mutate: markAsRead } = useMarkAsRead();

  const { data, isLoading, isFetching, refetch, fetchNextPage, hasNextPage, isFetchingNextPage } =
    useNotifications({
      limit: 50,
      ...paramsFor(filter),
    });

  const notifications = useMemo(() => data?.pages.flatMap((page) => page.data) ?? [], [data]);
  const loadMore = useCallback(() => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  }, [hasNextPage, isFetchingNextPage, fetchNextPage]);
  const unreadCount = unreadData?.count ?? 0;

  const handlePress = useCallback(
    (notification: AppNotification) => {
      haptics.selection();
      if (!notification.isRead) markAsRead(notification.id);
      if (notification.vehicleId) router.push(`/live/vehicle/${notification.vehicleId}`);
    },
    [markAsRead, router]
  );

  const handleMarkAll = useCallback(() => {
    markAllAsRead(undefined, {
      onSuccess: () => haptics.success(),
      onError: () => haptics.error(),
    });
  }, [markAllAsRead]);

  return (
    <SafeArea edges={['top']} className="flex-1 bg-surface-100 dark:bg-surface-950">
      <ScreenHeader
        title={t('alerts.title')}
        subtitle={unreadCount > 0 ? t('alerts.unread', { count: unreadCount }) : undefined}
        onBack={() => router.back()}
        right={
          unreadCount > 0 ? (
            <Pressable
              className="min-h-[44px] justify-center px-2 py-2 active:opacity-60"
              onPress={handleMarkAll}
              disabled={isMarkingAll}
              accessibilityRole="button"
              accessibilityLabel={t('alerts.markAllRead')}
            >
              <Text className="text-subhead font-medium text-primary-600 dark:text-primary-400">
                {isMarkingAll ? t('alerts.marking') : t('alerts.markAllRead')}
              </Text>
            </Pressable>
          ) : undefined
        }
      />

      <View className="py-2">
        <FilterChips
          options={filters}
          selected={filter}
          onChange={setFilter}
          label={t('alerts.filter')}
        />
      </View>

      <NotificationList
        notifications={notifications}
        isLoading={isLoading}
        isRefreshing={isFetching && !isLoading}
        onRefresh={refetch}
        onEndReached={loadMore}
        onPress={handlePress}
        emptyMessage={filter === 'unread' ? t('alerts.nothingUnread') : t('alerts.none')}
      />
    </SafeArea>
  );
}
