import type { en } from './locales/en';

/**
 * Types the translation keys, so `t('fleet.noVehicles')` is checked and a
 * typo is a compile error rather than a key rendered on screen.
 */
declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof en };
  }
}
