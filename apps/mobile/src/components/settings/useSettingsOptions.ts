import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_LANGUAGES } from '@/i18n';

/** The choices behind the appearance, units and language pickers. */
export function useSettingsOptions() {
  const { t } = useTranslation();

  const themes = useMemo(
    () => [
      {
        value: 'system' as const,
        label: t('settings.themeSystem'),
        description: t('settings.themeSystemHint'),
      },
      { value: 'light' as const, label: t('settings.themeLight') },
      { value: 'dark' as const, label: t('settings.themeDark') },
    ],
    [t]
  );

  const units = useMemo(
    () => [
      {
        value: 'km' as const,
        label: t('settings.unitsKm'),
        description: t('settings.unitsKmHint'),
      },
      {
        value: 'mi' as const,
        label: t('settings.unitsMi'),
        description: t('settings.unitsMiHint'),
      },
    ],
    [t]
  );

  // Each language is named in itself: someone looking for their own language
  // is not helped by seeing it written in one they cannot read.
  const languages = useMemo(
    () => SUPPORTED_LANGUAGES.map((entry) => ({ value: entry.code, label: entry.label })),
    []
  );

  return { themes, units, languages };
}
