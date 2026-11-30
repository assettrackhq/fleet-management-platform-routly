import type { Locale } from 'date-fns';
import { format, isValid, parseISO } from 'date-fns';
import { CalendarIcon } from 'lucide-react';
import * as React from 'react';
import type { Matcher } from 'react-day-picker';
import { Calendar } from './Calendar';
import { cn } from './cn';
import { FIELD } from './formField';
import { Popover, PopoverContent, PopoverTrigger } from './Popover';

/**
 * One date, chosen from a calendar.
 *
 * It replaces `<input type="date">`, which renders as a different control in
 * every browser — a spinner in Firefox, a native sheet on iOS, a Chrome widget
 * that ignores the theme entirely — so the same screen looked like three
 * different products depending on where it was opened.
 *
 * The value is an ISO `yyyy-MM-dd` string, because that is what every caller
 * already holds and what the API takes. Dates are parsed and formatted in local
 * time: `new Date('2026-08-26')` is UTC midnight, which is the previous day
 * anywhere west of Greenwich, and a date picker that shifts the date is worse
 * than no date picker.
 */

export interface DatePickerProps {
  /** ISO `yyyy-MM-dd`. Empty string means nothing is chosen. */
  value: string;
  onChange: (value: string) => void;
  /** Earliest selectable date, ISO `yyyy-MM-dd`. */
  min?: string;
  /** Latest selectable date, ISO `yyyy-MM-dd`. */
  max?: string;
  placeholder?: string;
  /** date-fns locale for month and weekday names. The app owns the language. */
  locale?: Locale;
  /** How the chosen date reads in the trigger. */
  displayFormat?: string;
  disabled?: boolean;
  id?: string;
  className?: string;
  'aria-label'?: string;
}

export const ISO_DATE = 'yyyy-MM-dd';

/**
 * The days a calendar must refuse, as react-day-picker matchers.
 *
 * `{ before: undefined }` is not "no lower bound" to that library — it is a
 * malformed matcher — so an absent bound has to be left out of the list rather
 * than passed as undefined.
 */
export function outOfBounds(min?: string, max?: string): Matcher[] | undefined {
  const matchers: Matcher[] = [];
  const before = parseIsoDate(min);
  const after = parseIsoDate(max);
  if (before) matchers.push({ before });
  if (after) matchers.push({ after });
  return matchers.length ? matchers : undefined;
}

/** Parses `yyyy-MM-dd` in local time, or returns undefined for anything else. */
export function parseIsoDate(value: string | undefined): Date | undefined {
  if (!value) return undefined;
  const parsed = parseISO(value);
  return isValid(parsed) ? parsed : undefined;
}

export function DatePicker({
  value,
  onChange,
  min,
  max,
  placeholder,
  locale,
  displayFormat = 'd MMM yyyy',
  disabled,
  id,
  className,
  'aria-label': ariaLabel,
}: DatePickerProps) {
  const [open, setOpen] = React.useState(false);
  const selected = parseIsoDate(value);

  const handleSelect = (date: Date | undefined) => {
    onChange(date ? format(date, ISO_DATE) : '');
    setOpen(false);
  };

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
            !selected && 'text-muted-foreground',
            className
          )}
        >
          <CalendarIcon className="h-4 w-4 shrink-0 text-muted-foreground" />
          <span className="truncate">
            {selected ? format(selected, displayFormat, { locale }) : (placeholder ?? '—')}
          </span>
        </button>
      </PopoverTrigger>

      <PopoverContent className="w-auto p-0">
        <Calendar
          mode="single"
          selected={selected}
          onSelect={handleSelect}
          defaultMonth={selected}
          locale={locale}
          disabled={outOfBounds(min, max)}
          // Focus moves into the grid when the popover opens, so a keyboard user
          // can walk the dates instead of tabbing back out to find them.
          autoFocus
        />
      </PopoverContent>
    </Popover>
  );
}
