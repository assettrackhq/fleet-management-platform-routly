import { useExportMaintenanceRecords } from '@/hooks';
import type { ExportFormat, RecordFilters } from '@/lib/api';
import { downloadBlobFile } from '@/lib/download';
import { RECEIPTS } from './JournalExport';

/**
 * The journal export: downloads exactly the cut the screen shows, named after
 * its last day. The menu key says whether the PDF carries the receipts.
 */
export function useJournalExport(cut: Omit<RecordFilters, 'limit' | 'cursor'>, lastDay: string) {
  const exporter = useExportMaintenanceRecords();

  const onExport = async (format: ExportFormat, key: string) => {
    const blob = await exporter.mutateAsync({
      ...cut,
      format,
      ...(key === RECEIPTS ? { attachments: true } : {}),
    });
    downloadBlobFile(blob, `maintenance-journal-${lastDay}.${format}`);
  };

  return { onExport };
}
