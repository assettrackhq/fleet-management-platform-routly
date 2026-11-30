import type { TFunction } from 'i18next';
import { Bell, Fuel } from 'lucide-react';
import { type RecordDescriptor, RelatedChip } from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import { replayWindow, TrackReplay } from '@/components/replay';
import type { EventDetail } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';

interface DescribeEventOptions {
  /** What the event type is called (`useEventTypeLabel`). */
  typeLabel: string;
  vehicleName: string;
  /** The moment a link asked the replay to open at. */
  focusAt?: string;
}

/** Fills and drains are events, but their notes are filed under their own type. */
function isFuelEvent(type: string): boolean {
  return type.startsWith('FUEL_');
}

/**
 * One event — an alert, a harsh brake, a fuel fill: its fields, and the
 * minutes of track around it as the first tab, opening at the event.
 */
export function describeEvent(
  t: TFunction,
  event: EventDetail,
  { typeLabel, vehicleName, focusAt }: DescribeEventOptions
): RecordDescriptor {
  const window = replayWindow(event.timestamp, event.endTimestamp);
  const notesType = isFuelEvent(event.type) ? 'fuel-event' : 'event';
  const hasPlace = event.lat != null && event.lon != null;
  const Icon = isFuelEvent(event.type) ? Fuel : Bell;

  return {
    icon: <Icon className="size-5" />,
    title: typeLabel,
    subtitle: `${vehicleName} · ${formatDateTime(new Date(event.timestamp))}`,
    record: { type: 'event', id: event.id },
    sections: [
      {
        title: t('records.sections.general'),
        defaultOpen: true,
        fields: [
          {
            label: t('common.vehicle'),
            value: <RelatedChip type="vehicle" id={event.vehicleId} label={vehicleName} />,
          },
          { label: t('common.type'), value: typeLabel },
          {
            label: t('common.time'),
            value: formatDateTime(new Date(event.timestamp), DATETIME_SECONDS),
          },
          {
            label: t('trips.end'),
            value:
              event.endTimestamp && formatDateTime(new Date(event.endTimestamp), DATETIME_SECONDS),
          },
          {
            label: t('replay.coordinates'),
            value: hasPlace ? `${event.lat?.toFixed(5)}, ${event.lon?.toFixed(5)}` : null,
          },
        ],
      },
    ],
    tabs: [
      {
        id: 'map',
        label: t('replay.mapTab'),
        render: () => (
          <TrackReplay
            vehicleId={event.vehicleId}
            from={window.from}
            to={window.to}
            focusAt={focusAt ?? event.timestamp}
          />
        ),
      },
      {
        id: 'timeline',
        label: t('records.timelineTitle'),
        render: () => <RecordTimeline type={notesType} id={event.id} />,
      },
      {
        id: 'notes',
        label: t('records.notesTitle'),
        render: () => <RecordNotes type={notesType} id={event.id} />,
      },
    ],
  };
}
