import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { BoardControls, PageBoard, usePageBoard } from '@/components/page-board';
import { RecordPager, useRecordSiblings } from '@/components/records';
import { PageBody, PageShell, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui';
import { type MapFocus, MapFocusContext } from '@/components/vehicle/mapFocus';
import { useOverviewBlocks } from '@/components/vehicle/overview/useOverviewBlocks';
import { resolveTab, type VehicleTab, visibleTabs } from '@/components/vehicle/tabs';
import { useActivities, useVehicleLive } from '@/hooks';
import type { VehicleDetailSdkResponse } from '@/lib/api';
import { AttentionStrip } from './attention/AttentionStrip';
import { useAttention } from './attention/useAttention';
import { HeaderActions } from './header/HeaderActions';
import { statusSince } from './header/statusSince';
import { VehicleHeader } from './header/VehicleHeader';
import { NowColumn } from './now/NowColumn';
import { PeriodPicker } from './state/PeriodPicker';
import { useVehiclePage } from './state/useVehiclePage';
import { TabPanels } from './tabs/TabPanels';

interface VehicleViewProps {
  vehicle: VehicleDetailSdkResponse;
  isFetching: boolean;
}

/**
 * One screen that answers "where is it, what is it doing, what is wrong": the
 * header and its status line, what needs attention, the live column beside
 * every tab, and the tabs under one period kept in the URL.
 */
export function VehicleView({ vehicle, isFetching }: VehicleViewProps) {
  const { t } = useTranslation();
  const page = useVehiclePage();
  const { live, channels } = useVehicleLive(vehicle.id);
  const open = useActivities({ vehicleId: vehicle.id, active: true, limit: 10 });

  const towed = (live?.assetClass ?? vehicle.assetClass) === 'UNPOWERED';
  // A trailer carries a fuel tab only when it reports fuel; a powered vehicle
  // is assumed to until the live snapshot says otherwise.
  const hasFuel = live ? typeof live.sensors.fuelLevel === 'number' : !towed;
  const tabs = useMemo(() => visibleTabs({ towed, hasFuelSensor: hasFuel }), [towed, hasFuel]);
  const current = resolveTab(page.tab, tabs);
  const { setTab } = page;

  const lastSeen = live?.lastSeen ?? vehicle.lastPosition?.timestamp;
  const attention = useAttention({
    vehicleId: vehicle.id,
    lastSeen,
    range: page.isoRange,
    hasFuel,
  });
  const blocks = useOverviewBlocks({
    vehicle,
    range: page.range,
    isoRange: page.isoRange,
    towed,
    hasFuel,
    tabs,
    onOpen: setTab,
  });
  const board = usePageBoard('vehicle', blocks);
  const [focus, setFocus] = useState<MapFocus | null>(null);
  const mapFocus = useMemo(() => ({ focus, setFocus }), [focus]);

  // Previous/next across the units list the reader came from, if any.
  const pager = useRecordSiblings('vehicle', vehicle.id);

  // The board is the overview's, so Customize belongs to the overview only, and
  // it sits after Edit, before the
  // refresh. While the board is being arranged its controls take the header
  // over rather than crowd in beside Command, Driver and Edit. `BoardControls`
  // renders nothing on a phone, so no space is held for it there.
  const onOverview = current === 'overview';
  const headerActions =
    onOverview && board.isEditing ? (
      <BoardControls board={board} />
    ) : (
      <HeaderActions
        vehicle={vehicle}
        provider={vehicle.provider ?? null}
        isFetching={isFetching}
        onOpenDevice={() => setTab('device')}
        customize={onOverview ? <BoardControls board={board} /> : null}
      />
    );

  return (
    <MapFocusContext.Provider value={mapFocus}>
      <PageShell>
        <PageBody className="[&>*+*]:mt-3">
          {pager && (
            <div className="flex justify-end">
              <RecordPager
                previousHref={pager.previousHref}
                nextHref={pager.nextHref}
                positionText={t('fleet.listCountOf', {
                  shown: pager.position,
                  total: pager.total,
                })}
                previousLabel={t('common.previous')}
                nextLabel={t('common.next')}
              />
            </div>
          )}
          <VehicleHeader
            vehicle={vehicle}
            live={live}
            since={statusSince(live?.status, open.data?.data ?? [], lastSeen)}
            actions={headerActions}
          />
          <AttentionStrip items={attention} onOpen={setTab} />

          <Tabs value={current} onValueChange={(next) => setTab(next as VehicleTab)}>
            <div className="flex flex-wrap items-center gap-2">
              <TabsList className="max-w-full overflow-x-auto">
                {tabs.map((tab) => (
                  <TabsTrigger key={tab} value={tab}>
                    {t(`vehiclePage.tabs.${tab}`)}
                  </TabsTrigger>
                ))}
              </TabsList>
              <div className="ml-auto">
                <PeriodPicker value={page.range} onChange={page.setRange} />
              </div>
            </div>

            {/* Below 1280px the live column sits above the tab rather than beside
              it: it is the "where is it" answer, and a phone reads top down. */}
            <div className="mt-3 grid items-start gap-3 xl:grid-cols-12">
              <aside className="min-w-0 xl:sticky xl:top-0 xl:order-2 xl:col-span-4">
                <NowColumn
                  vehicleId={vehicle.id}
                  name={vehicle.name}
                  live={live}
                  channels={channels}
                  towed={towed}
                  range={page.isoRange}
                />
              </aside>
              <div className="min-w-0 xl:order-1 xl:col-span-8">
                <TabsContent value="overview" className="mt-0">
                  <PageBoard blocks={blocks} board={board} />
                </TabsContent>
                <TabPanels
                  vehicle={vehicle}
                  towed={towed}
                  live={live}
                  channels={channels}
                  range={page.range}
                  isoRange={page.isoRange}
                />
              </div>
            </div>
          </Tabs>
        </PageBody>
      </PageShell>
    </MapFocusContext.Provider>
  );
}
