import type { TFunction } from 'i18next';
import { Route } from 'lucide-react';
import { type RecordDescriptor, RelatedChip } from '@/components/records';
import { RecordNotes, RecordTimeline, sensorStatSection } from '@/components/records/detail';
import type { TripDetailResponse } from '@/lib/api';
import { formatDistance, formatDuration, formatSpeed } from '@/lib/formatters';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { TRIP_TYPE_LABELS } from '../types';

/**
 * The detail endpoint's answer in the same shape, for a `?record=` the
 * current list does not hold: a pasted link, or a row that has since
 * scrolled out of the loaded pages.
 */
export function describeDetail(
  t: TFunction,
  trip: TripDetailResponse,
  listKey: string
): RecordDescriptor {
  return {
    icon: <Route className="size-5" />,
    title: trip.vehicle.name,
    subtitle: `${formatDateTime(new Date(trip.startTime))} · ${formatDistance(trip.distance)}`,
    record: { type: 'trip', id: trip.id, list: listKey },
    sections: [
      {
        title: t('records.sections.general'),
        defaultOpen: true,
        fields: [
          {
            label: t('common.vehicle'),
            value: <RelatedChip type="vehicle" id={trip.vehicleId} label={trip.vehicle.name} />,
          },
          {
            label: t('common.driver'),
            value: trip.driver && (
              <RelatedChip type="driver" id={trip.driver.id} label={trip.driver.name} />
            ),
          },
          {
            label: t('trips.start'),
            value: formatDateTime(new Date(trip.startTime), DATETIME_SECONDS),
          },
          {
            label: t('trips.end'),
            value: formatDateTime(new Date(trip.endTime), DATETIME_SECONDS),
          },
          { label: t('trips.fromAddress'), value: trip.startAddress },
          { label: t('trips.toAddress'), value: trip.endAddress },
          { label: t('common.distance'), value: formatDistance(trip.distance) },
          { label: t('common.duration'), value: formatDuration(trip.duration) },
          { label: t('common.maxSpeed'), value: formatSpeed(trip.maxSpeed) },
          { label: t('common.avgSpeed'), value: formatSpeed(trip.avgSpeed) },
          { label: t('trips.tripType'), value: t(TRIP_TYPE_LABELS[trip.tripType]) },
        ],
      },
      ...sensorStatSection(t, trip.sensorStats),
    ],
    tabs: [
      {
        id: 'timeline',
        label: t('records.timelineTitle'),
        render: () => <RecordTimeline type="trip" id={trip.id} />,
      },
      {
        id: 'notes',
        label: t('records.notesTitle'),
        render: () => <RecordNotes type="trip" id={trip.id} />,
      },
    ],
  };
}
