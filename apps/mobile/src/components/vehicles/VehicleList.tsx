import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { CardSkeleton } from '@/components/ui';
import { usePageContent } from '@/design/layout';
import { RefreshControl, Text, View } from '@/tw';
import { AnimatedView, FadeIn } from '@/tw/animated';
import type { Vehicle } from '@/types';
import { useFleetList } from './FleetSurface';
import { VehicleCard } from './VehicleCard';

/**
 * The fleet, listed on the map screen.
 *
 * Inside a sheet this has to be the sheet's own list rather than a plain
 * `FlatList`: the two of them are both trying to interpret an upward drag, and
 * only the sheet's version knows to scroll the rows while the sheet is
 * expanded and to drag the sheet when it is not. Beside the map in a panel
 * there is no sheet to talk to and a plain list is the right one — see
 * `FleetSurface`.
 */

interface VehicleListProps {
  vehicles: Vehicle[];
  isLoading?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  emptyMessage?: string;
  ListHeaderComponent?: React.ReactElement;
}

export function VehicleList({
  vehicles,
  isLoading,
  isRefreshing,
  onRefresh,
  emptyMessage = 'No vehicles found',
  ListHeaderComponent,
}: VehicleListProps) {
  const content = usePageContent('list');
  const List = useFleetList();
  const router = useRouter();

  const handlePress = useCallback(
    (vehicle: Vehicle) => router.push(`/live/vehicle/${vehicle.id}`),
    [router]
  );

  const renderItem = useCallback(
    ({ item }: { item: Vehicle }) => (
      <AnimatedView entering={FadeIn.duration(180)}>
        <VehicleCard vehicle={item} onPress={handlePress} />
      </AnimatedView>
    ),
    [handlePress]
  );

  const keyExtractor = useCallback((item: Vehicle) => item.id, []);

  const ListEmptyComponent = useCallback(
    () =>
      isLoading ? (
        <View>
          {Array.from({ length: 4 }, (_, index) => (
            // biome-ignore lint/suspicious/noArrayIndexKey: fixed placeholders, never reordered
            <CardSkeleton key={index} lines={1} />
          ))}
        </View>
      ) : (
        <View className="items-center py-12">
          <Text className="text-callout text-surface-500 dark:text-surface-400">
            {emptyMessage}
          </Text>
        </View>
      ),
    [isLoading, emptyMessage]
  );

  return (
    <List
      data={vehicles}
      renderItem={renderItem}
      keyExtractor={keyExtractor}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={ListEmptyComponent}
      contentContainerStyle={content}
      showsVerticalScrollIndicator={false}
      removeClippedSubviews
      initialNumToRender={8}
      maxToRenderPerBatch={8}
      windowSize={7}
      keyboardDismissMode="on-drag"
      refreshControl={
        onRefresh ? (
          <RefreshControl refreshing={isRefreshing || false} onRefresh={onRefresh} />
        ) : undefined
      }
    />
  );
}
