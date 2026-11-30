import type { Translations } from './locales/ru.js';

/**
 * Makes `t()` key-checked: a typo like t('nav.mpa') is a compile error rather
 * than a raw key rendered into the UI.
 */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: {
      translation: Translations;
    };
  }
}
