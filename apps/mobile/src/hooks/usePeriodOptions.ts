import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import type { FilterOption } from '@/components/ui';
import { PERIOD_KEYS, type Period } from '@/lib/range';

/**
 * The period chips, in the reader's language.
 *
 * The periods themselves are a module constant — they do not change — but
 * their labels do, so the words are resolved here rather than frozen into the
 * list at import time, which is when there is no language yet.
 */
export function usePeriodOptions(): ReadonlyArray<FilterOption<Period>> {
  const { t } = useTranslation();
  return useMemo(
    () => PERIOD_KEYS.map(({ value, key }) => ({ value, label: t(key as 'common.today') })),
    [t]
  );
}
