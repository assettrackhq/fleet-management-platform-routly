import { ChevronDown } from 'lucide-react';
import type { Ref, SelectHTMLAttributes } from 'react';
import { SELECT_CONTROL } from '@/components/ui';
import { cn } from '@/lib/utils';

interface SelectOption {
  value: string;
  label: string;
}

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'onChange'> {
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  label?: string;
  /** Fill the parent instead of hugging the longest option. */
  isFullWidth?: boolean;
  /** Classes for the outer box, e.g. a width that changes at a breakpoint. */
  wrapperClassName?: string;
  ref?: Ref<HTMLSelectElement>;
}

/**
 * No `forwardRef`: since React 19 a ref is an ordinary prop.
 */
export function Select({
  options,
  value,
  onChange,
  placeholder,
  label,
  isFullWidth = false,
  wrapperClassName,
  className,
  ref,
  ...props
}: SelectProps) {
  return (
    <div
      className={cn(
        'relative items-center',
        isFullWidth ? 'flex w-full min-w-0' : 'inline-flex',
        wrapperClassName
      )}
    >
      {label && (
        <span className="text-sm text-muted-foreground mr-2 whitespace-nowrap">{label}</span>
      )}
      <div className={cn('relative', isFullWidth && 'min-w-0 flex-1')}>
        <select
          ref={ref}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            SELECT_CONTROL,
            'cursor-pointer appearance-none pr-8',
            isFullWidth ? 'truncate' : 'w-auto',
            className
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
      </div>
    </div>
  );
}
