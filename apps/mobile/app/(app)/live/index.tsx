import type BottomSheet from '@gorhom/bottom-sheet';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { DriverList } from '@/components/drivers';
import { FleetMap } from '@/components/map/FleetMap';
import { ActionSheet } from '@/components/ui';
import {
  FleetMapControls,
  type FleetMode,
  FleetPanelLayout,
  FleetSheetHeader,
  FleetSheetLayout,
  useFleetMapActions,
  useSheetDetents,
  VehicleList,
} from '@/components/vehicles';
import { useLayout } from '@/design/layout';
import { useFleetFilters, useGeofences, useUnreadCount } from '@/hooks';
import * as haptics from '@/lib/haptics';
import { hasFix } from '@/lib/vehicle';
import { View } from '@/tw';
import type { VehicleStatus } from '@/types';

/**
 * The fleet.
 *
 * The map is the screen and everything else rides over it in a sheet — one
 * surface answering "where is everything" and "what have I got" depending on
 * how far the sheet is pulled.
 *
 * Drivers share the sheet rather than taking a tab of their own, because "who
 * is out" and "what is out" are the same question asked from two ends, and a
 * roster on a phone is almost always the first half of "call them".
 *
 * Zones are a layer rather than a list. Which zone a vehicle is sitting in is
 * a question about the map, and answering it anywhere else means asking the
 * reader to hold two pictures at once.
 *
 * Where there is width for both — a tablet, or a phone turned sideways — the
 * list stands beside the map instead of over it. A sheet is how a phone shows
 * two things at once because a phone can only afford one at a time; on a
 * tablet it is a metre-wide drawer covering a map that had room to spare.
 */

export default function FleetScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { height, isSideBySide, panelWidth } = useLayout();
  const sheet = useRef<BottomSheet>(null);
  const hasSettled = useRef(false);

  const [mode, setMode] = useState<FleetMode>('vehicles');
  const [areZonesShown, setAreZonesShown] = useState(false);
  const [isGroupPickerOpen, setIsGroupPickerOpen] = useState(false);
  const [detent, setDetent] = useState(1);
  const [headerHeight, setHeaderHeight] = useState(0);

  const fleet = useFleetFilters(mode === 'drivers');
  const actions = useFleetMapActions(sheet);
  const zones = useGeofences(areZonesShown);
  const { data: unread } = useUnreadCount();

  const located = useMemo(
    () => fleet.filteredVehicles.filter((vehicle) => hasFix(vehicle.lastPosition)),
    [fleet.filteredVehicles]
  );

  const visibleZones = useMemo(
    () => (areZonesShown ? (zones.data?.data ?? []) : undefined),
    [areZonesShown, zones.data]
  );

  const handleStatusChange = useCallback(
    (status: VehicleStatus | undefined) => {
      haptics.selection();
      fleet.setStatusFilter(status);
    },
    [fleet]
  );

  const header = (
    // Measured rather than assumed: the sheet's smallest stop has to clear its
    // own filters, and how tall they are depends on the text size the reader
    // has chosen as much as on the phone.
    <View onLayout={(event) => setHeaderHeight(event.nativeEvent.layout.height)}>
      <FleetSheetHeader
        mode={mode}
        onModeChange={setMode}
        counts={fleet.counts}
        statusFilter={fleet.statusFilter}
        onStatusChange={handleStatusChange}
        search={fleet.search}
        onSearchChange={fleet.setSearch}
        total={fleet.vehicles.length}
        hasGroups={fleet.hasGroups}
        isGroupFiltered={fleet.groupId !== 'all'}
        onOpenGroups={() => setIsGroupPickerOpen(true)}
      />
    </View>
  );

  const detents = useSheetDetents(headerHeight, height);

  const list =
    mode === 'vehicles' ? (
      <VehicleList
        vehicles={fleet.filteredVehicles}
        isLoading={fleet.vehiclesQuery.isLoading}
        isRefreshing={fleet.vehiclesQuery.isFetching && !fleet.vehiclesQuery.isLoading}
        onRefresh={fleet.vehiclesQuery.refetch}
        emptyMessage={fleet.vehicles.length === 0 ? t('fleet.noVehicles') : t('fleet.noMatches')}
        ListHeaderComponent={header}
      />
    ) : (
      <DriverList
        drivers={fleet.filteredDrivers}
        statusOf={fleet.statusOf}
        isLoading={fleet.driversQuery.isLoading}
        isRefreshing={fleet.driversQuery.isFetching && !fleet.driversQuery.isLoading}
        onRefresh={fleet.driversQuery.refetch}
        ListHeaderComponent={header}
      />
    );

  const controls = (
    <FleetMapControls
      onLocate={actions.handleLocate}
      areZonesShown={areZonesShown}
      onToggleZones={() => setAreZonesShown((shown) => !shown)}
      unreadCount={unread?.count ?? 0}
      onOpenAlerts={() => router.push('/live/alerts')}
    />
  );

  const groupPicker = (
    <ActionSheet
      isOpen={isGroupPickerOpen}
      title={t('fleet.group')}
      options={fleet.groupOptions}
      selected={fleet.groupId}
      onSelect={(value) => {
        fleet.setGroupId(value);
        setIsGroupPickerOpen(false);
      }}
      onClose={() => setIsGroupPickerOpen(false)}
    />
  );

  const map = (
    <FleetMap
      vehicles={located}
      onVehiclePress={actions.handleVehiclePress}
      // Beside the map nothing covers it, so nothing has to be framed around.
      bottomInset={isSideBySide ? 0 : detents[detent]}
      showsUserLocation={actions.isLocationGranted}
      focusOn={actions.focusOn}
      geofences={visibleZones}
      onGeofencePress={actions.handleZonePress}
    />
  );

  const parts = { map, controls, list, overlay: groupPicker, topInset: insets.top };

  if (isSideBySide) return <FleetPanelLayout {...parts} width={panelWidth} />;

  return (
    <FleetSheetLayout
      {...parts}
      sheetRef={sheet}
      detents={detents}
      // The opening snap comes through here too; only a move the reader asked
      // for should be felt.
      onDetentChange={(index) => {
        if (index >= 0) setDetent(index);
        if (hasSettled.current) haptics.selection();
        else hasSettled.current = true;
      }}
    />
  );
}
