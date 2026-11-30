import { segmentedItem, segmentedTrack } from '@routly/ui';
import { Map, Truck, Users } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { DashboardView } from '../hooks';

interface ViewModeToggleProps {
  value: DashboardView;
  onChange: (value: DashboardView) => void;
}

const options = [
  { value: 'map', labelKey: 'fleet.viewMap', icon: Map },
  { value: 'units', labelKey: 'fleet.viewUnits', icon: Truck },
  { value: 'drivers', labelKey: 'fleet.viewDrivers', icon: Users },
] as const;

/** Segmented control to switch the fleet screen between the map, the units
 *  table and the drivers table.
 *
 *  It had the right shape and the wrong grounds — `--background` raised out of
 *  a `--secondary` track, which is 0.02 of lightness in light mode and
 *  inverted in dark, where the page is darker than the track it was supposed
 *  to be sitting on top of. It takes the shared one now, so the dashboard's
 *  toggle, the Alerts tabs and the Settings tabs are one control. */
export function ViewModeToggle({ value, onChange }: ViewModeToggleProps) {
  const { t } = useTranslation();
  return (
    <div className={segmentedTrack('shrink-0')}>
      {options.map(({ value: v, labelKey, icon: Icon }) => {
        const active = value === v;
        return (
          <button
            key={v}
            type="button"
            onClick={() => onChange(v)}
            aria-pressed={active}
            // The label is hidden on a phone, where this is three icons in a
            // row; without it the buttons reach a screen reader as "button".
            aria-label={t(labelKey)}
            className={segmentedItem(active)}
          >
            <Icon className="w-4 h-4" />
            <span className="hidden whitespace-nowrap sm:inline">{t(labelKey)}</span>
          </button>
        );
      })}
    </div>
  );
}
