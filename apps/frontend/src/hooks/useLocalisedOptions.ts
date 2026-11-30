import type { ParseKeys } from 'i18next';
import { useTranslation } from 'react-i18next';

/**
 * Turns option lists that carry a translation key into ones that carry a label.
 *
 * Select options, table columns and segmented controls are declared as module
 * constants beside their component, which cannot call the hook. They hold the
 * key instead and this resolves it at render, keeping the key literal so a typo
 * is still a compile error, and returning a mutable array because that is what
 * the option props are typed as.
 */
export function useLocalisedOptions() {
  const { t } = useTranslation();

  return <T extends { labelKey: ParseKeys }>(options: readonly T[]) =>
    options.map((option) => ({ ...option, label: t(option.labelKey) }));
}
