import { useRouter } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { ListPlaceholder } from '@/components/ui';
import { useFleetList } from '@/components/vehicles';
import { usePageContent } from '@/design/layout';
import { RefreshControl } from '@/tw';
import { AnimatedView, FadeIn } from '@/tw/animated';
import type { Driver, VehicleStatus } from '@/types';
import { DriverCard } from './DriverCard';

/**
 * The roster, beside the fleet.
 *
 * Which kind of list it is depends on what it is standing on, for the same
 * reason the vehicle list's does — see `FleetSurface`.
 */

interface DriverListProps {
  drivers: Driver[];
  /** Resolves the live status of a driver's assigned vehicle; see `DriverCard`. */
  statusOf?: (vehicleId: string) => VehicleStatus | undefined;
  isLoading?: boolean;
  isRefreshing?: boolean;
  onRefresh?: () => void;
  ListHeaderComponent?: React.ReactElement;
}

export function DriverList({
  drivers,
  statusOf,
  isLoading,
  isRefreshing,
  onRefresh,
  ListHeaderComponent,
}: DriverListProps) {
  const content = usePageContent('list');
  const List = useFleetList();
  const { t } = useTranslation();
  const router = useRouter();

  const handlePress = useCallback(
    (driver: Driver) => router.push(`/live/driver/${driver.id}`),
    [router]
  );

  const renderItem = useCallback(
    ({ item }: { item: Driver }) => {
      const vehicleId = item.vehicles?.[0]?.id;
      return (
        <AnimatedView entering={FadeIn.duration(180)}>
          <DriverCard
            driver={item}
            status={vehicleId ? statusOf?.(vehicleId) : undefined}
            onPress={handlePress}
          />
        </AnimatedView>
      );
    },
    [handlePress, statusOf]
  );

  return (
    <List
      data={drivers}
      renderItem={renderItem}
      keyExtractor={(item: Driver) => item.id}
      ListHeaderComponent={ListHeaderComponent}
      ListEmptyComponent={
        <ListPlaceholder isLoading={isLoading} message={t('fleet.noDrivers')} lines={1} />
      }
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
