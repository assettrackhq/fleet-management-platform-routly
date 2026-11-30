import { Gauge } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { describeActivity } from '@/components/journal/describeActivity';
import type { RecordDescriptor } from '@/components/records';
import { useActivity } from '@/hooks';
import { useEventTypeLabel } from '@/lib/eventLabel';
import type { FlatViolation } from '@/lib/violationFormat';
import { describeViolation } from './describeViolation';

/**
 * The violation the panel is open on. The log's row first; a link to one off
 * the loaded pages falls back to its activity, drawn as the activity's page
 * draws it — the same record, without the score figures the feed carries.
 */
export function useViolationDescriptor(
  recordId: string | null,
  rows: FlatViolation[]
): { descriptor: RecordDescriptor | null; isLoading: boolean } {
  const { t } = useTranslation();
  const typeLabel = useEventTypeLabel();
  const row = recordId ? (rows.find((candidate) => candidate.id === recordId) ?? null) : null;
  const detail = useActivity(row || !recordId ? undefined : recordId);

  if (!recordId) return { descriptor: null, isLoading: false };
  if (row) return { descriptor: describeViolation(t, row), isLoading: false };
  if (detail.data) {
    const activity = detail.data;
    return {
      descriptor: describeActivity(t, activity, { typeLabel: typeLabel(activity.type) }),
      isLoading: false,
    };
  }
  const pending = detail.isLoading && !detail.isError;
  return {
    descriptor: {
      icon: <Gauge className="size-5" />,
      title: pending ? t('common.loading') : t('records.notFound'),
      record: { type: 'activity', id: recordId },
      sections: pending
        ? []
        : [
            {
              title: t('records.sections.general'),
              defaultOpen: true,
              fields: [
                { label: t('driving.violation'), value: t('records.notFoundHint'), wide: true },
              ],
            },
          ],
    },
    isLoading: pending,
  };
}
