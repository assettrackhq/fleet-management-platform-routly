import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ApiConnectionMonitor } from '@/components/ApiConnectionMonitor';
import { RecordHostContext } from '@/components/records';
import { useFleetStream } from '@/hooks/useFleetStream';
import { DriverPivot, FleetMapView, LiveToolbar } from './components';
import { FleetUnitsView } from './components/FleetUnitsView';
import { UnitPanel } from './components/unitPanel/UnitPanel';
import { useDashboardData, useViewMode } from './hooks';
import { useDashboardSelection } from './hooks/useDashboardSelection';
import { useDashboardRecordHost } from './useDashboardRecordHost';
import { useDrillOverlay } from './useDrillOverlay';

export default function DashboardPage() {
  const { t } = useTranslation();
  const [view, setView] = useViewMode();
  const data = useDashboardData(view === 'map');
  const {
    mapVehicles,
    mapVehiclesLoading,
    isFleetTruncated,
    search,
    setSearch,
    stateFilter,
    setStateFilter,
    liveStates,
    groupFilter,
    setGroupFilter,
    summaryData,
    vehiclesData,
    vehiclesError,
    refetch,
  } = data;
  // The toolbar's dot reads this; the live queries hold the socket through
  // their own hook, so this subscription costs no second connection.
  const streamStatus = useFleetStream();
  // Selection is owned here so the table and the map agree on it: if the map
  // kept its own, clicking a row would do nothing.
  // A link from a vehicle's page (`?view=map&vehicle=`) arrives with it picked.
  // A row click also writes `?record=`, which is what the side panel opens;
  // it highlights without navigating.
  const {
    recorded,
    panelTab,
    section,
    item,
    day,
    eventType,
    selectedId,
    setSelectedId,
    drillInto,
    handleSelect,
    closePanel,
    setPanelTab,
  } = useDashboardSelection(view);

  useEffect(() => {
    if (vehiclesError) {
      toast.error(t('fleet.loadFailed'), {
        description: vehiclesError.message,
        action: { label: t('common.retry'), onClick: () => refetch() },
      });
    }
  }, [vehiclesError, refetch, t]);

  const recordId = view === 'units' ? (recorded ?? null) : null;

  // The panel reads the selected row, not the URL: selection is seeded from
  // `?vehicle=` or `?record=` on arrival and written back on every pick, so
  // both restore it on reload.
  const selectedRow =
    selectedId != null ? (mapVehicles.find((vehicle) => vehicle.id === selectedId) ?? null) : null;

  // The drill-down belongs to the unit on the map; with no unit picked it draws nothing.
  const overlay = useDrillOverlay(view === 'map' && selectedRow ? { section, item } : {});

  // A unit or driver named inside a panel opens in this screen's own panel.
  const recordHost = useDashboardRecordHost(setSelectedId);

  return (
    <RecordHostContext.Provider value={recordHost}>
      <div className="flex h-full flex-col overflow-hidden bg-background">
        <LiveToolbar
          view={view}
          onViewChange={setView}
          total={summaryData?.total ?? vehiclesData?.pagination?.total ?? 0}
          streamStatus={streamStatus}
        />

        {view === 'drivers' ? (
          <main className="flex-1 overflow-auto px-4 py-4 sm:px-5">
            <DriverPivot />
          </main>
        ) : view === 'map' ? (
          <FleetMapView
            vehicles={mapVehicles}
            isLoading={mapVehiclesLoading}
            isTruncated={isFleetTruncated}
            totalCount={summaryData?.total ?? vehiclesData?.pagination?.total}
            selectedId={selectedId}
            onSelectVehicle={handleSelect}
            search={search}
            onSearchChange={setSearch}
            state={stateFilter}
            onStateChange={setStateFilter}
            states={liveStates}
            group={groupFilter}
            onGroupChange={setGroupFilter}
            overlay={overlay}
            panel={
              selectedRow ? (
                <UnitPanel
                  key={selectedRow.id}
                  row={selectedRow}
                  onClose={() => handleSelect(selectedRow.id)}
                  drill={{ section, item, day, eventType }}
                  onDrill={drillInto}
                />
              ) : undefined
            }
          />
        ) : (
          <FleetUnitsView
            data={data}
            selectedId={selectedId}
            recordId={recordId}
            panelTab={panelTab}
            onSelect={handleSelect}
            onPanelTabChange={setPanelTab}
            onClosePanel={closePanel}
          />
        )}

        <ApiConnectionMonitor compactMode />
      </div>
    </RecordHostContext.Provider>
  );
}
