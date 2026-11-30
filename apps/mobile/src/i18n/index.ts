import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { en } from './locales/en';
import { es } from './locales/es';

/**
 * Interface language.
 *
 * The phone already knows what language its owner reads, so that is the
 * starting point rather than a question asked on first launch. An explicit
 * choice in settings overrides it and is remembered.
 *
 * English is the fallback rather than the default: a key that only exists in
 * English renders as English, which is a worse answer than a translation and a
 * much better one than the key itself.
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'es', label: 'Español' },
] as const;

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

const isSupported = (code: string): code is LanguageCode =>
  SUPPORTED_LANGUAGES.some((entry) => entry.code === code);

/**
 * The device language, if this app speaks it.
 *
 * Read from `Intl` rather than from `expo-localization`. The native module is
 * a dependency, a pod and a rebuild for one string that Hermes already knows —
 * and on this Expo version its precompiled pod does not produce a Swift module
 * at all, so the app would not link.
 *
 * `resolvedOptions().locale` gives a tag like `es-MX`; this app translates at
 * the language level, so only the part before the dash matters.
 */
export function deviceLanguage(): LanguageCode {
  try {
    const tag = new Intl.DateTimeFormat().resolvedOptions().locale;
    const code = tag.split(/[-_]/)[0]?.toLowerCase() ?? '';
    if (isSupported(code)) return code;
  } catch {
    // A runtime without Intl is a runtime that gets English.
  }
  return 'en';
}

void i18n.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    es: { translation: es },
  },
  lng: deviceLanguage(),
  fallbackLng: 'en',
  // React escapes what it renders; i18next doing it again turns an apostrophe
  // into an entity on screen.
  interpolation: { escapeValue: false },
});

export default i18n;
