import { useId, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { EntityFilterSelect } from '@/components/filters/EntityFilterSelect';
import { DateRangeField, Label } from '@/components/ui';
import { useBuilderOptions } from './useBuilderOptions';

interface FilterSectionProps {
  dateRange: { from: string; to: string };
  onDateRangeChange: (range: { from: string; to: string }) => void;
  vehicleId?: string;
  onVehicleChange: (id: string | undefined) => void;
  groupId?: string;
  onGroupChange: (id: string | undefined) => void;
  driverId?: string;
  onDriverChange: (id: string | undefined) => void;
}

const contentProps = { side: 'bottom', sideOffset: 4 } as const;

export function FilterSection({
  dateRange,
  onDateRangeChange,
  vehicleId,
  onVehicleChange,
  groupId,
  onGroupChange,
  driverId,
  onDriverChange,
}: FilterSectionProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const { vehiclesData, groupsData, driversData } = useBuilderOptions();

  const vehicles = useMemo(() => vehiclesData ?? [], [vehiclesData]);
  const groups = useMemo(() => groupsData ?? [], [groupsData]);
  const drivers = useMemo(() => driversData ?? [], [driversData]);

  return (
    <div className="space-y-3">
      <Label>{t('kpiBuilder.filters')}</Label>

      <div>
        <label className="text-xs text-muted-foreground" htmlFor="kpi-range">
          {t('common.dateRange')}
        </label>
        <DateRangeField
          id="kpi-range"
          className="mt-1 h-10 w-full"
          value={dateRange}
          onChange={onDateRangeChange}
        />
      </div>

      <EntityFilterSelect
        id={`${fieldId}-vehicle`}
        label={t('common.vehicle')}
        allLabel={t('common.allVehicles')}
        value={vehicleId}
        onChange={onVehicleChange}
        options={vehicles}
        contentProps={contentProps}
      />
      <EntityFilterSelect
        id={`${fieldId}-group`}
        label={t('common.group')}
        allLabel={t('common.allGroups')}
        value={groupId}
        onChange={onGroupChange}
        options={groups}
        contentProps={contentProps}
      />
      <EntityFilterSelect
        id={`${fieldId}-driver`}
        label={t('common.driver')}
        allLabel={t('common.allDrivers')}
        value={driverId}
        onChange={onDriverChange}
        options={drivers}
        contentProps={contentProps}
      />
    </div>
  );
}
