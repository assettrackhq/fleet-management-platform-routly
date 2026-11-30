import { RecordHeader } from '@routly/ui';
import { Link } from '@tanstack/react-router';
import { Truck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { DrillSection } from '@/app/dashboard/drillSearch';
import { todayRange } from '@/app/dashboard/hooks/today';
import { recordHref } from '@/components/records';
import { BlockCard } from '@/components/vehicle/overview/BlockCard';
import type { VehicleTab } from '@/components/vehicle/tabs';
import type { LiveVehicle, SensorChannel } from '@/lib/api';
import type { FleetRow } from '../fleet-table';
import { StatusBadge } from '../StatusBadge';
import { EventsWidget } from './EventsWidget';
import { FuelWidget } from './FuelWidget';
import { LazyMount } from './LazyMount';
import { MaintenanceWidget } from './MaintenanceWidget';
import { NowWidget } from './NowWidget';
import { RegistryWidget } from './RegistryWidget';
import { SensorsWidget } from './SensorsWidget';
import { TodayWidget } from './TodayWidget';

interface UnitHomeProps {
  row: FleetRow;
  live: LiveVehicle | undefined;
  channels: SensorChannel[];
  towed: boolean;
  titleId: string;
  onClose: () => void;
  /** Opens a widget's category in place; without it the titles stay plain. */
  onOpen?: (section: DrillSection) => void;
}

/**
 * The unit panel's first page: the header and the widgets. Each widget's title
 * opens its category in the panel; the link beside it goes to the matching
 * vehicle-page tab.
 */
export function UnitHome({ row, live, channels, towed, titleId, onClose, onOpen }: UnitHomeProps) {
  const { t } = useTranslation();
  const range = todayRange();
  // The live feed says "parked"; the chip's labels, like the table, say "stopped".
  const status = live?.status === 'parked' ? 'stopped' : (live?.status ?? row.status);
  const hasFuelSensor = typeof live?.sensors?.fuelLevel === 'number';
  const open = (section: DrillSection) => (onOpen ? () => onOpen(section) : undefined);

  const tab = (tab: VehicleTab, label: string) => (
    <Link
      to="/dashboard/vehicles/$id"
      params={{ id: row.id }}
      search={{ tab }}
      className="text-xs text-muted-foreground transition-colors hover:text-accent"
    >
      {label}
    </Link>
  );

  return (
    <>
      <RecordHeader
        titleId={titleId}
        icon={<Truck className="size-5" />}
        title={row.name}
        subtitle={row.plateNumber ?? undefined}
        badge={<StatusBadge status={status} assetClass={row.assetClass} />}
        expandHref={recordHref('vehicle', row.id)}
        expandLabel={t('records.expand')}
        windowHref={recordHref('vehicle', row.id)}
        windowLabel={t('records.openInNewWindow')}
        onClose={onClose}
        closeLabel={t('fleet.unitPanel.closePanel')}
      />
      {/* Block flow, not a flex column: BlockCard is `min-h-0` so it can fill a
          board cell, and as a flex item here every card shrank to a sliver. */}
      <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
        <BlockCard title={t('fleet.unitPanel.now')}>
          {<NowWidget live={live} towed={towed} />}
        </BlockCard>

        <LazyMount>
          <BlockCard
            title={t('fleet.unitPanel.sensors')}
            aside={tab('data', t('vehiclePage.tabs.data'))}
            onOpen={open('sensors')}
          >
            <SensorsWidget live={live} channels={channels} towed={towed} />
          </BlockCard>
        </LazyMount>

        <LazyMount>
          <BlockCard
            title={t('fleet.unitPanel.today')}
            aside={tab('trips', t('vehiclePage.tabs.trips'))}
            onOpen={open('trips')}
          >
            <TodayWidget vehicleId={row.id} range={range} towed={towed} />
          </BlockCard>
        </LazyMount>

        <LazyMount>
          <BlockCard
            title={t('fleet.unitPanel.events')}
            aside={tab('events', t('vehiclePage.tabs.events'))}
            onOpen={open('events')}
          >
            <EventsWidget vehicleId={row.id} activeStates={live?.activeStates} />
          </BlockCard>
        </LazyMount>

        <LazyMount>
          <BlockCard
            title={t('fleet.unitPanel.maintenance')}
            aside={tab('maintenance', t('vehiclePage.tabs.maintenance'))}
            onOpen={open('maintenance')}
          >
            <MaintenanceWidget vehicleId={row.id} />
          </BlockCard>
        </LazyMount>

        <LazyMount>
          <BlockCard
            title={t('fleet.unitPanel.registry')}
            aside={tab('overview', t('vehiclePage.tabs.overview'))}
          >
            <RegistryWidget vehicleId={row.id} />
          </BlockCard>
        </LazyMount>

        {!towed && hasFuelSensor && (
          <LazyMount>
            <BlockCard
              title={t('fleet.unitPanel.fuel')}
              aside={tab('fuel', t('vehiclePage.tabs.fuel'))}
              onOpen={open('fuel')}
            >
              <FuelWidget live={live} />
            </BlockCard>
          </LazyMount>
        )}
      </div>
    </>
  );
}
