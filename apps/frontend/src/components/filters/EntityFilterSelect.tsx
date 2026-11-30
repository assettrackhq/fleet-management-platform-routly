import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@routly/ui';
import type { ComponentProps } from 'react';

interface EntityFilterSelectProps {
  id: string;
  label: string;
  /** The first option and the placeholder: the filter is off. */
  allLabel: string;
  value: string | undefined;
  onChange: (id: string | undefined) => void;
  options: { id: string; name: string }[];
  /** Classes for the box around label and control. */
  className?: string;
  labelClassName?: string;
  triggerClassName?: string;
  contentProps?: ComponentProps<typeof SelectContent>;
}

// 'all' is the Select's own sentinel: an empty-string item value is not allowed.
export function EntityFilterSelect({
  id,
  label,
  allLabel,
  value,
  onChange,
  options,
  className,
  labelClassName = 'text-xs text-muted-foreground',
  triggerClassName = 'mt-1',
  contentProps,
}: EntityFilterSelectProps) {
  return (
    <div className={className}>
      <label htmlFor={id} className={labelClassName}>
        {label}
      </label>
      <Select
        value={value ?? 'all'}
        onValueChange={(next) => onChange(next === 'all' ? undefined : next)}
      >
        <SelectTrigger id={id} className={triggerClassName}>
          <SelectValue placeholder={allLabel} />
        </SelectTrigger>
        <SelectContent {...contentProps}>
          <SelectItem value="all">{allLabel}</SelectItem>
          {options.map((option) => (
            <SelectItem key={option.id} value={option.id}>
              {option.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
