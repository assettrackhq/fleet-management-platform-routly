import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { GroupFilter } from '@/app/dashboard/components/GroupFilter';
import { Select } from '@/app/dashboard/components/Select';
import { SearchInput } from '@/components/ui';
import type { UnitFilters } from './useUnitRows';

interface UnitFiltersBarProps {
  filters: UnitFilters;
  onChange: (patch: Partial<UnitFilters>) => void;
  /** The column chooser, placed at the row's end. */
  trailing: ReactNode;
}

/**
 * Search over the loaded fleet, then the two filters the server applies:
 * group (subgroups included) and active. Device type joins them with the
 * catalogue in #109.
 */
export function UnitFiltersBar({ filters, onChange, trailing }: UnitFiltersBarProps) {
  const { t } = useTranslation();
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <div className="w-full sm:w-72">
        <SearchInput
          value={filters.search}
          onValueChange={(search) => onChange({ search })}
          placeholder={t('vehicles.search')}
        />
      </div>
      <GroupFilter value={filters.group} onChange={(group) => onChange({ group })} />
      <Select
        value={filters.active}
        onChange={(active) => onChange({ active: active as UnitFilters['active'] })}
        aria-label={t('unitProps.filters.status')}
        options={[
          { value: 'all', label: t('unitProps.filters.all') },
          { value: 'active', label: t('unitProps.filters.active') },
          { value: 'inactive', label: t('unitProps.filters.inactive') },
        ]}
      />
      <div className="ml-auto">{trailing}</div>
    </div>
  );
}
