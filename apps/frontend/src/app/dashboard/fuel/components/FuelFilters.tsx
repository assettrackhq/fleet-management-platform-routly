import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@routly/ui';
import type { ParseKeys } from 'i18next';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { FleetScopeSelects } from '@/components/filters/FleetScopeSelects';
import { Card, DateRangeField } from '@/components/ui';
import type { FuelGroupBy } from '@/lib/api';

export interface FuelFiltersValue {
  from: string;
  to: string;
  groupBy: FuelGroupBy;
  vehicleId?: string;
  groupId?: string;
  driverId?: string;
}

interface FuelFiltersProps {
  value: FuelFiltersValue;
  onChange: (value: FuelFiltersValue) => void;
}

// Keys, resolved at render: the four words already exist in `common`, and a
// second English copy here is a second thing to translate.
const groupByLabels: Record<FuelGroupBy, ParseKeys> = {
  vehicle: 'common.vehicle',
  driver: 'common.driver',
  group: 'common.group',
  date: 'common.date',
};

export function FuelFilters({ value, onChange }: FuelFiltersProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  // Six columns from xl, not lg. At 1024 the date range got two of six — 181px
  // for a label that needs 186, so "2 Sep 2026 — 9 Sep 2026" lost its year. The
  // fields stack until the row can actually hold them.
  return (
    <Card className="grid grid-cols-2 gap-3 p-4 md:grid-cols-4 xl:grid-cols-6">
      <div className="col-span-2 md:col-span-4 xl:col-span-2">
        <label className="text-xs text-muted-foreground" htmlFor="fuel-range">
          {t('common.dateRange')}
        </label>
        <DateRangeField
          id="fuel-range"
          className="mt-1 w-full"
          value={{ from: value.from, to: value.to }}
          onChange={(range) => onChange({ ...value, ...range })}
        />
      </div>
      <div>
        <label htmlFor={`${fieldId}-groupby`} className="text-xs text-muted-foreground">
          {t('fuel.groupBy')}
        </label>
        <Select
          value={value.groupBy}
          onValueChange={(next) => onChange({ ...value, groupBy: next as FuelGroupBy })}
        >
          <SelectTrigger id={`${fieldId}-groupby`} className="mt-1">
            <SelectValue placeholder={t('fuel.groupBy')} />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(groupByLabels).map(([value, key]) => (
              <SelectItem key={value} value={value}>
                {t(key)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <FleetScopeSelects value={value} onChange={(patch) => onChange({ ...value, ...patch })} />
    </Card>
  );
}
