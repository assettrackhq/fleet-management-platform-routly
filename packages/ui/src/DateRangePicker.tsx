import type { Locale } from 'date-fns';
import { format } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import * as React from 'react';
import type { DateRange } from 'react-day-picker';
import { Calendar } from './Calendar';
import { cn } from './cn';
import { ISO_DATE, outOfBounds, parseIsoDate } from './DatePicker';
import type { DateRangePreset, DateRangeValue } from './dateRangePresets';
import { FIELD } from './formField';
import { Popover, PopoverContent, PopoverTrigger } from './Popover';

/**
 * A start and an end, chosen together.
 *
 * Two separate date fields make the user hold the relationship in their head:
 * nothing stops them picking an end before the start, and they cannot see the
 * span they are choosing until both are set. Here the second click completes a
 * range that is drawn as they hover it, and the order sorts itself out.
 *
 * Presets are supplied by the caller rather than built in, because their labels
 * are words and this package does not translate. `buildRangePresets` covers the
 * usual set once the caller has provided the five strings.
 */

export { buildRangePresets } from './dateRangePresets';
export type { DateRangePreset, DateRangeValue };

export interface DateRangePickerProps {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
  /** Latest selectable date, ISO `yyyy-MM-dd` — usually today. */
  max?: string;
  min?: string;
  presets?: DateRangePreset[];
  locale?: Locale;
  displayFormat?: string;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  'aria-label'?: string;
}

export function DateRangePicker({
  value,
  onChange,
  max,
  min,
  presets,
  locale,
  displayFormat = 'd MMM yyyy',
  placeholder,
  disabled,
  id,
  className,
  'aria-label': ariaLabel,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);
  const from = parseIsoDate(value.from);
  const to = parseIsoDate(value.to);

  const handleSelect = (range: DateRange | undefined) => {
    // `to` is optional on react-day-picker's range, and a value with a start
    // but no end would have a caller fetching everything since the epoch. The
    // library happens to mirror the start into both ends on the first click, so
    // this is the type being honoured rather than a case seen in practice.
    const start = range?.from;
    if (!start) {
      onChange({ from: '', to: '' });
      return;
    }
    const end = range.to ?? start;
    onChange({ from: format(start, ISO_DATE), to: format(end, ISO_DATE) });
    if (range?.to) setOpen(false);
  };

  const label = from
    ? `${format(from, displayFormat, { locale })} — ${to ? format(to, displayFormat, { locale }) : '…'}`
    : (placeholder ?? '—');

  const activePreset = presets?.find((preset) => {
    const range = preset.range();
    return range.from === value.from && range.to === value.to;
  });

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          id={id}
          disabled={disabled}
          aria-label={ariaLabel}
          className={cn(
            FIELD,
            'flex items-center gap-2 text-left',
            !from && 'text-muted-foreground',
            className
          )}
        >
          <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="truncate">{label}</span>
        </button>
      </PopoverTrigger>

      <PopoverContent className="w-auto p-0">
        <div className="flex flex-col sm:flex-row">
          {presets?.length ? (
            <div className="flex shrink-0 flex-row gap-1 border-b border-border p-2 sm:flex-col sm:border-b-0 sm:border-r sm:p-3">
              {presets.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => {
                    onChange(preset.range());
                    setOpen(false);
                  }}
                  aria-pressed={activePreset?.key === preset.key}
                  className={cn(
                    'rounded-md px-3 py-2 text-left text-sm whitespace-nowrap transition-colors',
                    'hover:bg-accent hover:text-accent-foreground',
                    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    activePreset?.key === preset.key
                      ? 'bg-accent font-medium text-accent-foreground'
                      : 'text-muted-foreground'
                  )}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          ) : null}

          <Calendar
            mode="range"
            selected={from ? { from, to } : undefined}
            onSelect={handleSelect}
            defaultMonth={from}
            numberOfMonths={2}
            locale={locale}
            disabled={outOfBounds(min, max)}
            autoFocus
          />
        </div>
      </PopoverContent>
    </Popover>
  );
}
