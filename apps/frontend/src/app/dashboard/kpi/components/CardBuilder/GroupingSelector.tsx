import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@routly/ui';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui';
import { GROUPINGS } from '../../constants';
import type { GroupingType } from '../../types';

interface GroupingSelectorProps {
  value: GroupingType;
  onChange: (value: GroupingType) => void;
  allowNone?: boolean;
}

export function GroupingSelector({ value, onChange, allowNone = false }: GroupingSelectorProps) {
  const { t } = useTranslation();
  const fieldId = useId();
  const options = allowNone ? GROUPINGS : GROUPINGS.filter((g) => g.key !== 'none');

  return (
    <div>
      <Label htmlFor={`${fieldId}-grouping`}>{t('kpiBuilder.groupBy')}</Label>
      <Select value={value} onValueChange={(v) => onChange(v as GroupingType)}>
        <SelectTrigger id={`${fieldId}-grouping`} className="mt-1.5">
          <SelectValue />
        </SelectTrigger>
        <SelectContent side="bottom" sideOffset={4}>
          {options.map((g) => (
            <SelectItem key={g.key} value={g.key}>
              {t(g.labelKey)}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
