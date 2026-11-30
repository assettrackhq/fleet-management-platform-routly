import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useGroupsTree } from '@/hooks';
import { flattenGroups } from './groupOptions';
import { Select } from './Select';

interface GroupFilterProps {
  value: string;
  onChange: (value: string) => void;
  isFullWidth?: boolean;
  /** Classes for the control's outer box. */
  className?: string;
}

export function GroupFilter({ value, onChange, isFullWidth, className }: GroupFilterProps) {
  const { t } = useTranslation();
  const { data } = useGroupsTree();

  const options = useMemo(
    () => [{ value: 'all', label: t('fleet.allGroups') }, ...flattenGroups(data?.tree ?? [])],
    [data, t]
  );

  // One group means the filter can only ever say "all", so it is noise.
  if (options.length < 3) return null;

  return (
    <Select
      options={options}
      value={value}
      onChange={onChange}
      isFullWidth={isFullWidth}
      wrapperClassName={className}
      aria-label={t('fleet.groupFilter')}
    />
  );
}
