import i18n, { type BackendModule } from 'i18next';
import LanguageDetector from 'i18next-browser-languagedetector';
import { initReactI18next } from 'react-i18next';

/**
 * UI localisation.
 *
 * Russian is the default: the product is sold into a market where the
 * incumbent is Russian-language, so an English-only interface is a barrier
 * before anything else about the product is even evaluated. The detector still
 * honours the browser, and an explicit choice is remembered in localStorage.
 *
 * Only the language in use is downloaded. Each locale is its own chunk, fetched
 * through a backend when i18next first needs it, so the first paint carries
 * one language instead of both; a switch loads the other before it applies, so
 * no key is ever on screen. `i18nReady` settles once the first one is in.
 */

export const SUPPORTED_LANGUAGES = [
  { code: 'ru', label: 'Русский' },
  { code: 'en', label: 'English' },
] as const;

type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code'];

const STORAGE_KEY = 'routly.language';
const DEFAULT_LANGUAGE: LanguageCode = 'ru';

const locales: Record<LanguageCode, () => Promise<object>> = {
  ru: () => import('./locales/ru.js').then((module) => module.ru),
  en: () => import('./locales/en.js').then((module) => module.en),
};

const isSupported = (code: string): code is LanguageCode => code in locales;

const localeBackend: BackendModule = {
  type: 'backend',
  init: () => {},
  read(language, _namespace, callback) {
    if (!isSupported(language)) {
      callback(new Error(`No locale for ${language}`), null);
      return;
    }
    locales[language]().then(
      (resources) => callback(null, resources),
      (error: Error) => callback(error, null)
    );
  },
};

/** The stored choice, else the browser's, as a supported code ("ru-RU" is "ru"). */
function detectLanguage(): LanguageCode {
  const found = new LanguageDetector(null, {
    order: ['localStorage', 'navigator'],
    lookupLocalStorage: STORAGE_KEY,
  }).detect();
  const candidates = Array.isArray(found) ? found : [found];
  for (const candidate of candidates) {
    const code = candidate?.split('-')[0];
    if (code && isSupported(code)) return code;
  }
  return DEFAULT_LANGUAGE;
}

export const i18nReady = i18n
  .use(localeBackend)
  .use(initReactI18next)
  .init({
    lng: detectLanguage(),
    // Both locales carry every key, and a fallback language would be loaded
    // alongside the one in use: the download this exists to avoid.
    fallbackLng: false,
    supportedLngs: SUPPORTED_LANGUAGES.map((l) => l.code),
    interpolation: {
      // React already escapes rendered values.
      escapeValue: false,
    },
  })
  .then(() => undefined);

// An explicit choice, and the language in use, are remembered for the next visit.
i18n.on('languageChanged', (language) => {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Storage can be refused (private windows); the choice then lasts the visit.
  }
});

export default i18n;
