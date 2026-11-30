import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { BoardBlock } from '@/components/page-board';
import { DayBlock } from '@/components/vehicle/overview/day/DayBlock';
import type { DayRange } from '@/components/vehicle/period';
import type { VehicleTab } from '@/components/vehicle/tabs';
import type { VehicleResponse } from '@/lib/api';
import { AlertsBlock } from './AlertsBlock';
import { FiguresBlock } from './FiguresBlock';
import { MaintenanceBlock } from './MaintenanceBlock';
import { PassportBlock } from './PassportBlock';

export interface OverviewScope {
  vehicle: VehicleResponse;
  range: DayRange;
  isoRange: { from: string; to: string };
  towed: boolean;
  hasFuel: boolean;
  tabs: readonly VehicleTab[];
  onOpen: (tab: VehicleTab) => void;
}

/**
 * The overview as blocks on the page board (spec V8), under the key `vehicle`.
 * The ids are what a saved layout is written under, so they stay as they are
 * once shipped. The defaults put the figures and the day above the fold.
 */
export function useOverviewBlocks(scope: OverviewScope): BoardBlock[] {
  const { t } = useTranslation();
  const { vehicle, range, isoRange, towed, hasFuel, tabs, onOpen } = scope;

  return useMemo(() => {
    const openIf = (tab: VehicleTab) => (tabs.includes(tab) ? () => onOpen(tab) : undefined);
    return [
      {
        id: 'figures',
        title: t('vehiclePage.blocks.figures'),
        content: (
          <FiguresBlock
            vehicleId={vehicle.id}
            range={isoRange}
            towed={towed}
            hasFuel={hasFuel}
            tabs={tabs}
            onOpen={onOpen}
          />
        ),
        at: [0, 0, 12, 2],
        minW: 6,
        minH: 2,
      },
      {
        id: 'day',
        title: t('vehiclePage.day.title'),
        content: <DayBlock vehicleId={vehicle.id} range={range} />,
        at: [0, 2, 12, 9],
        minW: 6,
        minH: 5,
      },
      {
        id: 'passport',
        title: t('vehiclePage.passport.title'),
        content: <PassportBlock vehicle={vehicle} />,
        at: [0, 11, 6, 8],
        minW: 4,
        minH: 4,
      },
      {
        id: 'maintenance',
        title: t('vehiclePage.maintenance.title'),
        content: <MaintenanceBlock vehicle={vehicle} onOpenAll={openIf('maintenance')} />,
        at: [6, 11, 6, 4],
        minW: 3,
        minH: 3,
      },
      {
        id: 'alerts',
        title: t('vehiclePage.alerts.title'),
        content: <AlertsBlock vehicleId={vehicle.id} onOpenAll={openIf('events')} />,
        at: [6, 15, 6, 4],
        minW: 3,
        minH: 3,
      },
    ];
  }, [t, vehicle, range, isoRange, towed, hasFuel, tabs, onOpen]);
}
