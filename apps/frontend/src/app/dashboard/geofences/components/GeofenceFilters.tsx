import { GeofenceCategory } from '@routly/shared';
import { useTranslation } from 'react-i18next';
import { Select } from '@/app/dashboard/components/Select';
import { SearchInput } from '@/components/ui';

interface Group {
  id: string;
  name: string;
}

interface GeofenceFiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  selectedCategory: GeofenceCategory | '';
  onCategoryChange: (value: GeofenceCategory | '') => void;
  selectedGroup: string;
  onGroupChange: (value: string) => void;
  groups: Group[];
}

export function GeofenceFilters({
  search,
  onSearchChange,
  selectedCategory,
  onCategoryChange,
  selectedGroup,
  onGroupChange,
  groups,
}: GeofenceFiltersProps) {
  const { t } = useTranslation();
  const categoryOptions = [
    { value: '', label: t('geofences.allCategories') },
    ...Object.values(GeofenceCategory).map((value) => ({
      value,
      label: t(`geofences.categories.${value}` as 'geofences.categories.DEPOT'),
    })),
  ];
  const groupOptions = [
    { value: '', label: t('common.allGroups') },
    ...groups.map((group) => ({ value: group.id, label: group.name })),
  ];

  // Search across the full width on a phone with the two filters sharing the
  // row under it; one row from `sm` up. Squeezed into one row on a phone the
  // search box shrank to its own icon.
  return (
    <div className="grid grid-cols-2 gap-2 sm:flex sm:items-center">
      <div className="col-span-2 sm:max-w-md sm:flex-1">
        <SearchInput
          value={search}
          onValueChange={onSearchChange}
          placeholder={t('geofences.search')}
        />
      </div>
      <div className="sm:w-52">
        <Select
          options={categoryOptions}
          value={selectedCategory}
          onChange={(value) => onCategoryChange(value as GeofenceCategory | '')}
          isFullWidth
          aria-label={t('geofences.allCategories')}
        />
      </div>
      <div className="sm:w-52">
        <Select
          options={groupOptions}
          value={selectedGroup}
          onChange={onGroupChange}
          isFullWidth
          aria-label={t('common.allGroups')}
        />
      </div>
    </div>
  );
}
