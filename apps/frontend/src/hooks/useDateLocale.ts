import type { Locale } from 'date-fns';
import { enGB, ru } from 'date-fns/locale';
import { useTranslation } from 'react-i18next';

/**
 * The date-fns locale matching the language the interface is in.
 *
 * The shared components take a locale rather than reading one, so that
 * `@routly/ui` stays free of i18n and the admin console — which has no
 * translation layer at all — can use the same calendar. This hook is where the
 * product answers the question for them.
 *
 * It goes through `useTranslation` rather than the i18next singleton so a
 * language change re-renders the calendar; reading `i18n.language` directly
 * would leave month names in the previous language until something else
 * happened to re-render.
 */

const LOCALES: Record<string, Locale> = { en: enGB, ru };

export function useDateLocale(): Locale {
  const { i18n } = useTranslation();
  const language = (i18n.language || 'en').split('-')[0];
  return LOCALES[language] ?? ru;
}
