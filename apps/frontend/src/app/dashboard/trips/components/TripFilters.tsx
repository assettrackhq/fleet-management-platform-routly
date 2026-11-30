import type { ParseKeys } from 'i18next';
import { Car, Tag, X } from 'lucide-react';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { DriverSelect } from '@/app/dashboard/components/DriverSelect';
import { GroupFilter } from '@/app/dashboard/components/GroupFilter';
import { useVehicleOptions } from '@/app/dashboard/components/useVehicleOptions';
import { Button, DateRangeField, Input } from '@/components/ui';
import { MultiSelectCombobox } from '@/components/ui/MultiSelectCombobox';
import { useIsNarrow } from '@/hooks/useMediaQuery';
import type { TripType } from '@/lib/api';
import { toDateInputValue } from '@/lib/dates';
import { NO_TRIP_FILTERS, TRIP_TYPE_LABELS, type TripFiltersState } from '../types';

interface TripFiltersProps {
  filters: TripFiltersState;
  onChange: (filters: TripFiltersState) => void;
}

export function TripFilters({ filters, onChange }: TripFiltersProps) {
  const { t } = useTranslation();
  const isNarrow = useIsNarrow();
  const today = toDateInputValue(new Date());
  const {
    options: vehicleOptions,
    isLoading: isLoadingVehicles,
    search: vehicleSearch,
  } = useVehicleOptions(filters.vehicleIds);

  const tripTypeOptions = useMemo(
    () =>
      (Object.entries(TRIP_TYPE_LABELS) as [TripType, ParseKeys][]).map(([value, key]) => ({
        value,
        label: t(key),
      })),
    [t]
  );

  const clearFilters = () => {
    onChange(NO_TRIP_FILTERS);
    vehicleSearch.setValue('');
  };

  const hasFilters =
    filters.vehicleIds.length > 0 ||
    filters.tripTypes.length > 0 ||
    filters.groupId !== null ||
    filters.driverId !== null ||
    filters.minDistance !== null ||
    filters.from !== null ||
    filters.to !== null;

  return (
    // A grid until the row is wide enough to hold the filters in two lines:
    // flex-wrap at a tablet's width left them in five ragged rows.
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:flex xl:flex-wrap xl:items-center">
      <MultiSelectCombobox
        options={vehicleOptions}
        value={filters.vehicleIds}
        onChange={(vehicleIds) => onChange({ ...filters, vehicleIds })}
        onSearch={vehicleSearch.setValue}
        searchValue={vehicleSearch.value}
        placeholder={t('common.allVehicles')}
        allSelectedLabel={t('common.allVehicles')}
        icon={<Car className="w-4 h-4 text-muted-foreground" />}
        isLoading={isLoadingVehicles}
        showSelectAll={true}
        className="min-w-0 xl:min-w-[180px]"
      />

      <MultiSelectCombobox
        options={tripTypeOptions}
        value={filters.tripTypes}
        onChange={(tripTypes) => onChange({ ...filters, tripTypes: tripTypes as TripType[] })}
        placeholder={t('common.allTypes')}
        allSelectedLabel={t('common.allTypes')}
        icon={<Tag className="w-4 h-4 text-muted-foreground" />}
        showSelectAll={false}
        className="min-w-0 xl:min-w-[140px]"
      />

      <GroupFilter
        isFullWidth
        className="xl:w-auto"
        value={filters.groupId ?? 'all'}
        onChange={(group) => onChange({ ...filters, groupId: group === 'all' ? null : group })}
      />

      <DriverSelect
        value={filters.driverId}
        onChange={(driverId) => onChange({ ...filters, driverId })}
        placeholder={t('fleet.selectDriver')}
        className="min-w-0 xl:min-w-[180px]"
      />

      <Input
        type="number"
        min={0}
        value={filters.minDistance ?? ''}
        onChange={(event) => {
          const value = event.target.value === '' ? null : Number(event.target.value);
          onChange({
            ...filters,
            minDistance: value === null || Number.isNaN(value) ? null : value,
          });
        }}
        placeholder={t('trips.minDistance')}
        aria-label={t('trips.minDistance')}
        className="min-w-0 xl:w-36"
      />

      {/* One control for one range. It used to be two date inputs side by side,
          which let someone pick an end before the start and gave no sight of
          the span until both were set. */}
      <DateRangeField
        className="col-span-2 w-full md:col-span-1 xl:w-[280px]"
        aria-label={t('trips.fromDate')}
        max={today}
        value={{ from: filters.from ?? '', to: filters.to ?? '' }}
        onChange={(range) =>
          onChange({ ...filters, from: range.from || null, to: range.to || null })
        }
      />

      {/* On a phone the sheet has its own Reset. */}
      {!isNarrow && hasFilters && (
        <Button variant="ghost" onClick={clearFilters}>
          <X className="w-4 h-4" />
          {t('common.clear')}
        </Button>
      )}
    </div>
  );
}
