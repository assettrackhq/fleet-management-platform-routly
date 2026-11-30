import { Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { describeMaintenanceRecord } from '@/components/maintenance/describeMaintenanceRecord';
import type { RecordEditing } from '@/components/maintenance/MaintenanceRecordHome';
import type { RecordDescriptor } from '@/components/records';
import { useMaintenanceRecord } from '@/hooks';
import type { MaintenanceRecordView } from '@/lib/api';

/**
 * The journal row the panel is open on. The loaded page's row first — after
 * an edit the journal refetches and the panel follows it — and the record
 * endpoint for a link to a row off this page.
 */
export function useMaintenanceRecordDescriptor(
  recordId: string | null,
  rows: MaintenanceRecordView[],
  editing: RecordEditing
): { descriptor: RecordDescriptor | null; isLoading: boolean } {
  const { t } = useTranslation();
  const row = recordId ? (rows.find((candidate) => candidate.id === recordId) ?? null) : null;
  const detail = useMaintenanceRecord(row || !recordId ? undefined : recordId);

  if (!recordId) return { descriptor: null, isLoading: false };
  const record = row ?? detail.data;
  if (record)
    return { descriptor: describeMaintenanceRecord(t, record, editing), isLoading: false };
  const pending = detail.isLoading && !detail.isError;
  return {
    descriptor: {
      icon: <Wrench className="size-5" />,
      title: pending ? t('common.loading') : t('records.notFound'),
      record: { type: 'maintenance', id: recordId },
      sections: pending
        ? []
        : [
            {
              title: t('records.sections.general'),
              defaultOpen: true,
              fields: [
                { label: t('maintenance.journal'), value: t('records.notFoundHint'), wide: true },
              ],
            },
          ],
    },
    isLoading: pending,
  };
}
