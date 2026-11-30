import { Truck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { RecordDescriptor } from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import { useVehicle } from '@/hooks';
import type { FleetRow } from '../components/fleet-table';
import { describeDetail } from './describeDetail';
import { describeRow } from './describeRow';

/**
 * The units table's rows as record-shell descriptors.
 *
 * The panel prefers the table's row: it already carries the live snapshot the
 * columns render, so the Home fields agree with the table by construction. A
 * pasted `?record=` for a vehicle off the current page falls back to the
 * detail endpoint and adapts it into the same shape; the place name is the
 * one thing the detail response does not carry, and its field reads as a
 * dash there rather than as a different answer.
 *
 * Either way there is a descriptor the moment there is a `?record=`: the panel
 * opens on the press, with its own skeleton while the detail travels and with
 * the record named as missing when it never arrives. A null descriptor would
 * mean no panel at all, and a `?record=` for a vehicle that no longer exists
 * would read as nothing having happened.
 */
export function useUnitDescriptor(
  recordId: string | null,
  rows: FleetRow[],
  /** The `?list=` key the full page walks the current list by. */
  listKey: string
): { descriptor: RecordDescriptor | null; isLoading: boolean } {
  const { t } = useTranslation();
  const row = recordId ? (rows.find((candidate) => candidate.id === recordId) ?? null) : null;
  const { data: detail, isLoading, isError } = useVehicle(row || !recordId ? undefined : recordId);

  if (!recordId) return { descriptor: null, isLoading: false };
  if (row) return { descriptor: describeRow(t, row, listKey), isLoading: false };
  if (detail) return { descriptor: describeDetail(t, detail, listKey), isLoading: false };
  const pending = isLoading && !isError;
  const tabs = [
    {
      id: 'timeline',
      label: t('records.timelineTitle'),
      render: () => <RecordTimeline type="vehicle" id={recordId} />,
    },
    {
      id: 'notes',
      label: t('records.notesTitle'),
      render: () => <RecordNotes type="vehicle" id={recordId} />,
    },
  ];
  return {
    descriptor: {
      icon: <Truck className="size-5" />,
      title: pending ? t('common.loading') : t('records.notFound'),
      record: { type: 'vehicle', id: recordId, list: listKey },
      tabs,
      sections: pending
        ? []
        : [
            {
              title: t('records.sections.general'),
              defaultOpen: true,
              fields: [
                { label: t('common.vehicle'), value: t('records.notFoundHint'), wide: true },
              ],
            },
          ],
    },
    isLoading: pending,
  };
}
