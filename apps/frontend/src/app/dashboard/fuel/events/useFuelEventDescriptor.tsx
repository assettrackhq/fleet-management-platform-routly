import { Fuel } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { describeEvent } from '@/components/journal/describeEvent';
import type { RecordDescriptor } from '@/components/records';
import { useEvent, useVehicle } from '@/hooks';
import type { FuelEventRow } from '@/lib/api';
import { useEventTypeLabel } from '@/lib/eventLabel';
import { describeFuelEvent } from './describeFuelEvent';

/**
 * The panel's descriptor for `?record=`. The table's row first; a pasted link
 * to an event off this page falls back to the event endpoint, drawn as the
 * event's own page draws it. Until either lands, the panel shows its skeleton.
 */
export function useFuelEventDescriptor(
  recordId: string | null,
  rows: FuelEventRow[]
): { descriptor: RecordDescriptor | null; isLoading: boolean } {
  const { t } = useTranslation();
  const typeLabel = useEventTypeLabel();
  const row = recordId ? (rows.find((candidate) => candidate.id === recordId) ?? null) : null;
  const detail = useEvent(row || !recordId ? undefined : recordId);
  const { data: vehicle } = useVehicle(detail.data?.vehicleId);

  if (!recordId) return { descriptor: null, isLoading: false };
  if (row) return { descriptor: describeFuelEvent(t, row, typeLabel(row.type)), isLoading: false };
  if (detail.data) {
    const event = detail.data;
    return {
      descriptor: describeEvent(t, event, {
        typeLabel: typeLabel(event.type),
        vehicleName: vehicle?.name ?? t('common.vehicle'),
      }),
      isLoading: false,
    };
  }
  const pending = detail.isLoading && !detail.isError;
  return {
    descriptor: {
      icon: <Fuel className="size-5" />,
      title: pending ? t('common.loading') : t('records.notFound'),
      record: { type: 'event', id: recordId },
      sections: pending
        ? []
        : [
            {
              title: t('records.sections.general'),
              defaultOpen: true,
              fields: [
                { label: t('fuel.eventsTitle'), value: t('records.notFoundHint'), wide: true },
              ],
            },
          ],
    },
    isLoading: pending,
  };
}
