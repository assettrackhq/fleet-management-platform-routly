import { useTranslation } from 'react-i18next';
import { Select } from '@/app/dashboard/components/Select';
import { SearchInput } from '@/components/ui';
import { DOMAINS } from '../types';

interface FiltersProps {
  search: string;
  onSearchChange: (value: string) => void;
  domainFilter: string;
  onDomainChange: (value: string) => void;
}

export function Filters({ search, onSearchChange, domainFilter, onDomainChange }: FiltersProps) {
  const { t } = useTranslation();
  const options = [
    { value: '', label: t('admin.allDomains') },
    ...DOMAINS.map((domain) => ({
      value: domain,
      label: t(`admin.eventDomains.${domain}` as 'admin.eventDomains.GENERAL'),
    })),
  ];
  return (
    <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="sm:max-w-md sm:flex-1">
        <SearchInput
          value={search}
          onValueChange={onSearchChange}
          placeholder={t('admin.searchByName')}
        />
      </div>
      <div className="sm:w-56">
        <Select
          options={options}
          value={domainFilter}
          onChange={onDomainChange}
          isFullWidth
          aria-label={t('admin.allDomains')}
        />
      </div>
    </div>
  );
}
