import {
  buildRangePresets,
  DatePicker,
  type DatePickerProps,
  DateRangePicker,
  type DateRangePickerProps,
} from '@routly/ui';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useDateLocale } from '@/hooks';

/**
 * The product's date fields: the shared pickers with this app's language
 * already attached.
 *
 * `@routly/ui` deliberately does not translate — that is what lets the admin
 * console, which has no i18n, use the same calendar. The cost is that every
 * call site would otherwise have to pass a locale and five preset labels. These
 * two wrappers pay it once.
 */

type DateFieldProps = Omit<DatePickerProps, 'locale' | 'placeholder'> & {
  placeholder?: string;
};

export function DateField({ placeholder, ...props }: DateFieldProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();
  return (
    <DatePicker locale={locale} placeholder={placeholder ?? t('common.pickDate')} {...props} />
  );
}

type DateRangeFieldProps = Omit<DateRangePickerProps, 'locale' | 'placeholder'> & {
  placeholder?: string;
  /** Set false on a screen where the ranges make no sense, such as a form. */
  showPresets?: boolean;
};

export function DateRangeField({
  placeholder,
  showPresets = true,
  presets: override,
  ...props
}: DateRangeFieldProps) {
  const { t } = useTranslation();
  const locale = useDateLocale();

  const defaults = useMemo(
    () =>
      buildRangePresets({
        today: t('common.today'),
        yesterday: t('common.yesterday'),
        last7: t('common.last7Days'),
        last30: t('common.last30Days'),
        thisMonth: t('common.thisMonth'),
      }),
    [t]
  );

  return (
    <DateRangePicker
      locale={locale}
      presets={showPresets ? (override ?? defaults) : undefined}
      placeholder={placeholder ?? t('common.dateRange')}
      aria-label={props['aria-label'] ?? t('common.dateRange')}
      {...props}
    />
  );
}
