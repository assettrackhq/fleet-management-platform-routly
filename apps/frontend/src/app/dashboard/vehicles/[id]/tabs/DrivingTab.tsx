import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  BOARD_KEYS,
  boardKindOf,
  useBoardBlocks,
} from '@/app/dashboard/eco-driving/driving/boardLayouts';
import { ObjectsTab } from '@/app/dashboard/eco-driving/driving/ObjectsTab';
import { ViolationsTab } from '@/app/dashboard/eco-driving/driving/ViolationsTab';
import { usePageBoard } from '@/components/page-board';
import { SegmentedControl } from '@/components/ui';
import type { DayRange } from '@/components/vehicle/period';

type View = 'vehicles' | 'violations';

interface DrivingTabProps {
  vehicleId: string;
  range: DayRange;
}

/**
 * "Driving": the Eco-Driving screens narrowed to this vehicle — its score
 * and where the points went, then every violation on the map and the feed.
 *
 * The blocks sit on the Eco-Driving page's own boards, so an arrangement made
 * there is the one shown here; this tab only reads it. Criteria and severity
 * filters stay on that page, where the whole fleet is in view to compare.
 */
export function DrivingTab({ vehicleId, range }: DrivingTabProps) {
  const { t } = useTranslation();
  const [view, setView] = useState<View>('vehicles');
  const board = usePageBoard(BOARD_KEYS[boardKindOf(view)], useBoardBlocks(view));
  const params = useMemo(
    () => ({
      ...range,
      vehicleIds: [vehicleId],
      driverIds: [],
      criteria: [],
      severity: [],
    }),
    [range, vehicleId]
  );

  return (
    <div className="space-y-3">
      <SegmentedControl
        options={[
          { value: 'vehicles', label: t('vehiclePage.driving.score') },
          { value: 'violations', label: t('vehiclePage.driving.violations') },
        ]}
        value={view}
        onChange={setView}
        stretch={false}
        aria-label={t('vehiclePage.tabs.driving')}
      />
      {view === 'vehicles' ? (
        <ObjectsTab by="vehicles" params={params} board={board} />
      ) : (
        <ViolationsTab params={params} board={board} />
      )}
    </div>
  );
}
