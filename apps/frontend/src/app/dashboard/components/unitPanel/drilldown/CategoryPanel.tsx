import { ArrowLeft, X } from 'lucide-react';
import { type ComponentType, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { FleetRow } from '@/app/dashboard/components/fleet-table';
import type { DrillSection, DrillState } from '@/app/dashboard/drillSearch';
import { dayBounds } from '@/components/vehicle/overview/day/segments';
import type { LiveVehicle, SensorChannel } from '@/lib/api';
import { toDateInputValue } from '@/lib/dates';
import { DayPicker } from './DayPicker';
import { EventsCategory } from './EventsCategory';
import { FuelCategory } from './FuelCategory';
import { MaintenanceCategory } from './MaintenanceCategory';
import { SensorsCategory } from './SensorsCategory';
import { TripsCategory } from './TripsCategory';
import type { CategoryProps } from './types';

/** The body each category draws under the panel's header and day. */
const BODIES: Record<DrillSection, ComponentType<CategoryProps>> = {
  trips: TripsCategory,
  events: EventsCategory,
  sensors: SensorsCategory,
  fuel: FuelCategory,
  maintenance: MaintenanceCategory,
};

/** Categories read for a day; maintenance is due dates and history, not a day. */
const DATED: ReadonlySet<DrillSection> = new Set(['trips', 'events', 'sensors', 'fuel']);

const ICON_BUTTON =
  'flex size-11 shrink-0 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground';

interface CategoryPanelProps {
  row: FleetRow;
  section: DrillSection;
  item?: string;
  day?: string;
  eventType?: string;
  live: LiveVehicle | undefined;
  channels: SensorChannel[];
  towed: boolean;
  titleId: string;
  /** The rest of the drill-down; the section stays as it is. */
  onDrill: (next: Omit<DrillState, 'section'>) => void;
  onBack: () => void;
  onClose: () => void;
}

/**
 * One widget of the unit panel opened up: its category for a day, with the
 * map still beside it. The header steps back to the widgets; the day picker
 * belongs to the category alone, so the Live list itself stays on now.
 */
export function CategoryPanel({
  row,
  section,
  item,
  day,
  eventType,
  live,
  channels,
  towed,
  titleId,
  onDrill,
  onBack,
  onClose,
}: CategoryPanelProps) {
  const { t } = useTranslation();
  const today = toDateInputValue(new Date());
  const current = day ?? today;
  const window = useMemo(() => {
    const bounds = dayBounds(current);
    return { from: new Date(bounds.start).toISOString(), to: new Date(bounds.end).toISOString() };
  }, [current]);
  const Body = BODIES[section];

  return (
    <>
      <div className="flex items-center gap-1 border-b border-border px-2 py-1.5">
        <button
          type="button"
          onClick={onBack}
          aria-label={t('drilldown.back')}
          className={ICON_BUTTON}
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="truncate text-base font-semibold text-foreground">
            {t(`drilldown.sections.${section}`)}
          </h2>
          <p className="truncate text-xs text-muted-foreground">
            {[row.name, row.plateNumber].filter(Boolean).join(' · ')}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('fleet.unitPanel.closePanel')}
          className={ICON_BUTTON}
        >
          <X className="size-4" />
        </button>
      </div>
      {DATED.has(section) && (
        <div className="border-b border-border px-3 py-2">
          {/* A new day drops the row picked on the old one but keeps the
              type filter. Today is the default, so it leaves the URL. */}
          <DayPicker
            day={current}
            onChange={(next) => onDrill({ eventType, day: next === today ? undefined : next })}
          />
        </div>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        {Body ? (
          <Body
            vehicleId={row.id}
            window={window}
            day={current}
            item={item}
            onItem={(next) => onDrill({ day, eventType, item: next })}
            eventType={eventType}
            onEventType={(next) => onDrill({ day, item, eventType: next })}
            live={live}
            channels={channels}
            towed={towed}
          />
        ) : null}
      </div>
    </>
  );
}
