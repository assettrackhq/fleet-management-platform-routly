import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@routly/ui';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FleetScopeSelects } from '@/components/filters/FleetScopeSelects';
import { Checkbox, DateRangeField, Input } from '@/components/ui';
import type { FuelEventType } from '@/lib/api';

export interface FuelEventFiltersValue {
  from: string;
  to: string;
  type?: FuelEventType;
  vehicleId?: string;
  groupId?: string;
  driverId?: string;
  minVolume?: number;
  suddenOnly?: boolean;
}

/** How many filters beyond the period are set: the badge on a phone's Filters button. */
export function countFuelEventFilters(value: FuelEventFiltersValue): number {
  return [
    value.type,
    value.vehicleId,
    value.groupId,
    value.driverId,
    value.minVolume,
    value.suddenOnly,
  ].filter((field) => field !== undefined && field !== '' && field !== false).length;
}

/** Every filter off, the period kept. */
export function clearFuelEventFilters(value: FuelEventFiltersValue): FuelEventFiltersValue {
  return { from: value.from, to: value.to };
}

interface FuelEventFiltersProps {
  value: FuelEventFiltersValue;
  onChange: (value: FuelEventFiltersValue) => void;
}

export function FuelEventFilters({ value, onChange }: FuelEventFiltersProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  return (
    // The other list pages' filter row: unlabelled controls in a grid, one
    // wrapping line from xl, so the table starts near the top of a tablet.
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:flex xl:flex-wrap xl:items-center">
      <div className="col-span-2 xl:w-64">
        <label className="sr-only" htmlFor="fuel-events-range">
          {t('common.dateRange')}
        </label>
        <DateRangeField
          id="fuel-events-range"
          className="w-full"
          value={{ from: value.from, to: value.to }}
          onChange={(range) => onChange({ ...value, ...range })}
        />
      </div>
      <div className="min-w-0 xl:w-40">
        <label htmlFor={`${fieldId}-type`} className="sr-only">
          {t('common.type')}
        </label>
        <Select
          value={value.type ?? 'all'}
          onValueChange={(next) =>
            onChange({ ...value, type: next === 'all' ? undefined : (next as FuelEventType) })
          }
        >
          <SelectTrigger id={`${fieldId}-type`} className="min-h-[44px]">
            <SelectValue placeholder={t('common.allTypes')} />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{t('common.allTypes')}</SelectItem>
            <SelectItem value="FUEL_FILL">{t('fuel.fill')}</SelectItem>
            <SelectItem value="FUEL_DRAIN">{t('fuel.drain')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <FleetScopeSelects
        value={value}
        onChange={(patch) => onChange({ ...value, ...patch })}
        className="min-w-0 xl:w-40"
        labelClassName="sr-only"
        triggerClassName="min-h-[44px]"
      />
      <Input
        aria-label={t('fuel.minVolume')}
        placeholder={t('fuel.minVolume')}
        className="min-h-[44px] min-w-0 xl:w-40"
        type="number"
        min={0}
        value={value.minVolume ?? ''}
        onChange={(event) => {
          const next = event.target.value;
          const numeric = Number(next);
          onChange({
            ...value,
            minVolume: next === '' || Number.isNaN(numeric) ? undefined : numeric,
          });
        }}
      />
      <label className="flex min-h-[44px] items-center gap-2 text-sm text-foreground">
        <Checkbox
          checked={value.suddenOnly ?? false}
          onChange={(event) => onChange({ ...value, suddenOnly: event.target.checked })}
        />
        {t('fuel.suddenOnly')}
      </label>
    </div>
  );
}
