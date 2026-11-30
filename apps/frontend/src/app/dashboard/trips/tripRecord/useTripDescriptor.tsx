import { Route } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RecordDescriptor } from '@/components/records';
import { useTrip } from '@/hooks';
import type { TripResponse } from '@/lib/api';
import { describeDetail } from './describeDetail';
import { describeRow } from './describeRow';
import { useTripStatKeys } from './useTripStatKeys';

/**
 * The trips table's rows as record-shell descriptors.
 *
 * The panel prefers the table's row: it already carries the score the
 * columns render, so the two agree by construction. A pasted `?record=` for
 * a trip off the loaded pages falls back to the detail endpoint and adapts
 * it into the same shape.
 *
 * Either way there is a descriptor the moment there is a `?record=`: the
 * panel opens on the press, with its own skeleton while the detail travels
 * and with the record named as missing when it never arrives.
 */
export function useTripDescriptor(
  recordId: string | null,
  rows: TripResponse[],
  /** The `?list=` key the full page walks the current list by. */
  listKey: string
): { descriptor: RecordDescriptor | null; isLoading: boolean } {
  const { t } = useTranslation();
  const row = recordId ? (rows.find((candidate) => candidate.id === recordId) ?? null) : null;
  const statKeys = useTripStatKeys();
  const {
    data: detail,
    isLoading,
    isError,
  } = useTrip(row || !recordId ? undefined : recordId, statKeys);

  if (!recordId) return { descriptor: null, isLoading: false };
  if (row) return { descriptor: describeRow(t, row, listKey), isLoading: false };
  if (detail) return { descriptor: describeDetail(t, detail, listKey), isLoading: false };
  const pending = isLoading && !isError;
  return {
    descriptor: {
      icon: <Route className="size-5" />,
      title: pending ? t('common.loading') : t('records.notFound'),
      record: { type: 'trip', id: recordId, list: listKey },
      sections: pending
        ? []
        : [
            {
              title: t('records.sections.general'),
              defaultOpen: true,
              fields: [{ label: t('trips.title'), value: t('records.notFoundHint'), wide: true }],
            },
          ],
    },
    isLoading: pending,
  };
}
