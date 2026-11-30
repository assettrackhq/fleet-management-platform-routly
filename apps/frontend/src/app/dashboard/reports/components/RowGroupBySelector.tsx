import { useTranslation } from 'react-i18next';
import { ROW_GROUP_OPTIONS } from '../catalog';
import type { RowGroupBy } from '../types';

interface RowGroupBySelectorProps {
  value: RowGroupBy;
  onChange: (value: RowGroupBy) => void;
  /** The type's own groupings (`ROW_GROUP_BY_FOR`); every grouping when absent. */
  options?: readonly RowGroupBy[];
}

export function RowGroupBySelector({ value, onChange, options }: RowGroupBySelectorProps) {
  const { t } = useTranslation();
  const visible = options
    ? ROW_GROUP_OPTIONS.filter((o) => options.includes(o.id))
    : ROW_GROUP_OPTIONS;
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-medium text-foreground">{t('reports.groupRowsBy')}</h3>
      <div className="grid grid-cols-2  gap-3">
        {visible.map((option) => (
          <label
            key={option.id}
            className={`flex items-center gap-2 p-3 rounded-md border cursor-pointer transition-colors ${
              value === option.id
                ? 'border-accent bg-accent/5'
                : 'border-border hover:bg-secondary/50'
            }`}
          >
            <input
              type="radio"
              name="rowGroupBy"
              value={option.id}
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              className="size-4 shrink-0 accent-accent"
            />
            <span className="text-foreground">{t(option.labelKey)}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
