import type { TFunction } from 'i18next';
import { Route } from 'lucide-react';
import { type RecordDescriptor, RelatedChip } from '@/components/records';
import { RecordNotes, RecordTimeline, sensorStatSection } from '@/components/records/detail';
import type { TripResponse } from '@/lib/api';
import { formatDistance, formatDuration, formatSpeed } from '@/lib/formatters';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { TRIP_TYPE_LABELS } from '../types';

/**
 * A logbook row as the panel's Home fields, plus its Timeline and Notes.
 * The Map tab arrives with the replay issue; the panel does not wait for it.
 */
export function describeRow(t: TFunction, row: TripResponse, listKey: string): RecordDescriptor {
  return {
    icon: <Route className="size-5" />,
    title: row.vehicle.name,
    subtitle: `${formatDateTime(new Date(row.startTime))} · ${formatDistance(row.distance)}`,
    record: { type: 'trip', id: row.id, list: listKey },
    sections: [
      {
        title: t('records.sections.general'),
        defaultOpen: true,
        fields: [
          {
            label: t('common.vehicle'),
            value: <RelatedChip type="vehicle" id={row.vehicleId} label={row.vehicle.name} />,
          },
          {
            label: t('common.driver'),
            value: row.driver && (
              <RelatedChip type="driver" id={row.driver.id} label={row.driver.name} />
            ),
          },
          {
            label: t('trips.start'),
            value: formatDateTime(new Date(row.startTime), DATETIME_SECONDS),
          },
          { label: t('trips.end'), value: formatDateTime(new Date(row.endTime), DATETIME_SECONDS) },
          { label: t('trips.fromAddress'), value: row.startAddress },
          { label: t('trips.toAddress'), value: row.endAddress },
          { label: t('common.distance'), value: formatDistance(row.distance) },
          { label: t('common.duration'), value: formatDuration(row.duration) },
          { label: t('common.maxSpeed'), value: formatSpeed(row.maxSpeed) },
          { label: t('common.avgSpeed'), value: formatSpeed(row.avgSpeed) },
          { label: t('trips.tripType'), value: t(TRIP_TYPE_LABELS[row.tripType]) },
        ],
      },
      ...sensorStatSection(t, row.sensorStats),
    ],
    tabs: [
      {
        id: 'timeline',
        label: t('records.timelineTitle'),
        render: () => <RecordTimeline type="trip" id={row.id} />,
      },
      {
        id: 'notes',
        label: t('records.notesTitle'),
        render: () => <RecordNotes type="trip" id={row.id} />,
      },
    ],
  };
}
