import { useCallback } from 'react';
import { ListPlaceholder } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { FlatList, RefreshControl } from '@/tw';
import { AnimatedView, FadeIn } from '@/tw/animated';
import type { AppNotification } from '@/types';
import { NotificationCard } from './NotificationCard';

interface NotificationListProps {
  notifications: AppNotification[];
  isLoading?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  /** Asks for the next page when the list is scrolled to its end. */
  onEndReached?: () => void;
  onPress?: (notification: AppNotification) => void;
  emptyMessage?: string;
  ListHeaderComponent?: React.ReactElement;
}

export function NotificationList({
  notifications,
  isLoading,
  isRefreshing,
  onRefresh,
  onEndReached,
  onPress,
  emptyMessage = 'No alerts',
  ListHeaderComponent,
}: NotificationListProps) {
  const content = usePageContent();
  const renderItem = useCallback(
    ({ item }: { item: AppNotification }) => (
      <AnimatedView entering={FadeIn.duration(180)}>
        <NotificationCard notification={item} onPress={onPress} />
      </AnimatedView>
    ),
    [onPress]
  );

  const ListEmptyComponent = useCallback(
    () => <ListPlaceholder isLoading={isLoading} message={emptyMessage} />,
    [isLoading, emptyMessage]
  );

  return (
    <FlatList
      data={notifications}
      renderItem={renderItem}
      keyExtractor={(item) => item.id}
      onEndReached={onEndReached}
      onEndReachedThreshold={0.5}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={ListEmptyComponent}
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
