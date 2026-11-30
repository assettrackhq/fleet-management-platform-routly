import { useTranslation } from 'react-i18next';
import { type ExportChoice, ExportControl } from '@/components/ExportControl';
import { useRole } from '@/hooks';
import type { ExportFormat } from '@/lib/api';

interface JournalExportProps {
  onExport: (format: ExportFormat, key: string) => Promise<unknown>;
}

/**
 * The journal as a file, with the current filters. The receipts merge is a
 * line of its own in the menu rather than a checkbox beside it: it is a
 * different file, and only a manager may build it — the API refuses anyone
 * else.
 */
export function JournalExport({ onExport }: JournalExportProps) {
  const { t } = useTranslation();
  const { isAtLeast } = useRole();
  const choices: ExportChoice[] = [
    { key: 'csv', format: 'csv', label: t('common.exportFormats.csv') },
    { key: 'xlsx', format: 'xlsx', label: t('common.exportFormats.xlsx') },
    { key: 'pdf', format: 'pdf', label: t('common.exportFormats.pdf') },
    ...(isAtLeast('MANAGER')
      ? [{ key: RECEIPTS, format: 'pdf' as const, label: t('maintenance.exportAttachments') }]
      : []),
  ];

  return (
    <ExportControl
      choices={choices}
      onExport={onExport}
      successMessage={t('maintenance.exported')}
      errorMessage={t('maintenance.exportFailed')}
    />
  );
}

/** The menu key of the PDF with the records' receipts appended. */
export const RECEIPTS = 'pdf-receipts';
