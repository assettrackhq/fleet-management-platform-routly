import i18n from '@/i18n';

/**
 * The locale every number and date in the interface is written in.
 *
 * `toLocaleString()` with no argument asks the browser, not the interface, so a
 * Russian session on an English-language machine got "Aug 14, 2026" and
 * "1,234.5" between Russian labels. Everything that formats for display passes
 * this instead.
 *
 * English is British rather than American: the product is metric throughout,
 * and a dispatcher reads a 24-hour clock and day-before-month more readily than
 * "6:00 PM, 8/14".
 */
export function currentLocale(): string {
  const language = (i18n.resolvedLanguage ?? i18n.language ?? 'ru').split('-')[0];
  return language === 'en' ? 'en-GB' : 'ru-RU';
}

// Building an Intl formatter is the expensive part, and a table formats a
// column of numbers per render. Memoised by locale as well as options, so a
// language switch gets new formatters rather than the old language's.
const numberFormats = new Map<string, Intl.NumberFormat>();

export function formatNumber(value: number, options?: Intl.NumberFormatOptions): string {
  const locale = currentLocale();
  const key = `${locale}|${JSON.stringify(options ?? {})}`;
  let format = numberFormats.get(key);
  if (!format) {
    format = new Intl.NumberFormat(locale, options);
    numberFormats.set(key, format);
  }
  return format.format(value);
}

const dateFormats = new Map<string, Intl.DateTimeFormat>();

export function formatDateTime(value: Date | number, options?: Intl.DateTimeFormatOptions): string {
  const locale = currentLocale();
  const key = `${locale}|${JSON.stringify(options ?? {})}`;
  let format = dateFormats.get(key);
  if (!format) {
    format = new Intl.DateTimeFormat(locale, options);
    dateFormats.set(key, format);
  }
  return format.format(value);
}

const CLOCK: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };

/** Hours and minutes, the way every timeline and trip row shows a time of day. */
export function formatTime(value: Date | number): string {
  return formatDateTime(value, CLOCK);
}

/**
 * What `toLocaleDateString()`, `toLocaleString()` and `toLocaleTimeString()`
 * print with no options — numeric day, month and year, and a clock with
 * seconds. Tables that format dates with those keep exactly that output; only
 * the locale comes from the interface rather than the browser.
 */
export const DATE_NUMERIC: Intl.DateTimeFormatOptions = {
  day: 'numeric',
  month: 'numeric',
  year: 'numeric',
};

export const TIME_SECONDS: Intl.DateTimeFormatOptions = {
  hour: 'numeric',
  minute: 'numeric',
  second: 'numeric',
};

export const DATETIME_SECONDS: Intl.DateTimeFormatOptions = { ...DATE_NUMERIC, ...TIME_SECONDS };
