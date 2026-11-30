import { useTranslation } from 'react-i18next';

/** The record table's own control labels, the same on every section's table. */
export function useRecordTableLabels() {
  const { t } = useTranslation();
  return {
    retryLabel: t('common.retry'),
    previousLabel: t('common.previous'),
    nextLabel: t('common.next'),
    showColumnsLabel: t('fleet.columns'),
    showAllLabel: t('fleet.resetColumns'),
    moveUpLabel: (column: string) => t('fleet.moveColumnUp', { column }),
  };
}

/** The record panel's header labels. */
export function useRecordPanelLabels() {
  const { t } = useTranslation();
  return {
    homeLabel: t('records.home'),
    expandLabel: t('records.expand'),
    windowLabel: t('records.openInNewWindow'),
    closeLabel: t('records.closePanel'),
  };
}

/**
 * Beside a table: pinned under the header on a wide screen, bounded to it.
 * From `lg` to `xl` a 400-px column would leave the list about 300 px, so
 * there the panel floats over the table's right edge instead of squeezing it.
 */
export const PANEL_BESIDE_TABLE =
  'lg:fixed lg:inset-y-4 lg:right-4 lg:left-auto lg:z-40 lg:shadow-lg xl:sticky xl:inset-auto xl:top-4 xl:z-auto xl:max-h-[calc(100dvh-14rem)] xl:shadow-sm';
