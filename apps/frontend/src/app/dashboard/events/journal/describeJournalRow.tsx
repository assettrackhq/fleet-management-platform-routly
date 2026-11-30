import type { TFunction } from 'i18next';
import { BellRing } from 'lucide-react';
import { describeActivity } from '@/components/journal/describeActivity';
import { describeEvent } from '@/components/journal/describeEvent';
import { type RecordDescriptor, RelatedChip } from '@/components/records';
import { capturedSensorSection, sensorStatSection } from '@/components/records/detail';
import { replayWindow, TrackReplay } from '@/components/replay';
import type { JournalRow, Severity } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';

const when = (iso: string | null) => (iso ? formatDateTime(new Date(iso), DATETIME_SECONDS) : null);

/**
 * An alert in the panel: who, how loud, where it stands, and the track
 * around it. An alert raised by an event opens that event's page; one with
 * no event keeps the vehicle as the page it expands to.
 */
function describeAlert(t: TFunction, row: JournalRow, typeLabel: string): RecordDescriptor {
  const window = replayWindow(row.begin, row.end);
  return {
    icon: <BellRing className="size-5" />,
    title: row.title ?? typeLabel,
    subtitle: `${row.Vehicle.name} · ${formatDateTime(new Date(row.begin))}`,
    record: row.eventId
      ? { type: 'event', id: row.eventId }
      : { type: 'vehicle', id: row.vehicleId },
    sections: [
      {
        title: t('records.sections.general'),
        defaultOpen: true,
        fields: [
          {
            label: t('common.vehicle'),
            value: <RelatedChip type="vehicle" id={row.vehicleId} label={row.Vehicle.name} />,
          },
          { label: t('common.type'), value: typeLabel },
          {
            label: t('replay.severity'),
            value: row.severity && t(`alerts.severity.${row.severity as Severity}`),
          },
          {
            label: t('journal.panel.status'),
            value:
              row.status && t(`alerts.status.${row.status as 'NEW'}`, { defaultValue: row.status }),
          },
          { label: t('trips.start'), value: when(row.begin) },
          { label: t('trips.end'), value: when(row.end) },
          {
            label: t('journal.panel.raisedBy'),
            value: row.eventId && <RelatedChip type="event" id={row.eventId} label={typeLabel} />,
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
            vehicleId={row.vehicleId}
            from={window.from}
            to={window.to}
            focusAt={row.begin}
          />
        ),
      },
    ],
  };
}

/**
 * One journal row as the record panel draws it. An activity and an event go
 * through their own pages' descriptors, built from the row the table already
 * holds, so the panel and the full page say the same thing. The sensor
 * values its event captured, and the statistics the table's columns asked
 * for, follow as sections of their own.
 */
export function describeJournalRow(
  t: TFunction,
  row: JournalRow,
  typeLabel: string
): RecordDescriptor {
  const descriptor = describeSource(t, row, typeLabel);
  const sensors = [
    ...capturedSensorSection(t, row.sensorValues),
    ...sensorStatSection(t, row.sensorStats),
  ];
  return sensors.length > 0
    ? { ...descriptor, sections: [...descriptor.sections, ...sensors] }
    : descriptor;
}

function describeSource(t: TFunction, row: JournalRow, typeLabel: string): RecordDescriptor {
  if (row.source === 'activity') {
    return describeActivity(
      t,
      {
        id: row.id,
        vehicleId: row.vehicleId,
        driverId: row.driverId,
        type: row.type,
        begin: row.begin,
        end: row.end,
        metrics: row.metrics,
        partition: '',
        tags: [],
        severity: row.severity ?? undefined,
        Driver: row.Driver,
        Vehicle: row.Vehicle,
      },
      { typeLabel }
    );
  }
  if (row.source === 'event') {
    return describeEvent(
      t,
      {
        id: row.id,
        vehicleId: row.vehicleId,
        type: row.type,
        timestamp: row.begin,
        endTimestamp: row.end,
        lat: row.lat,
        lon: row.lon,
        data: row.metrics,
        createdAt: row.begin,
      },
      { typeLabel, vehicleName: row.Vehicle.name }
    );
  }
  return describeAlert(t, row, typeLabel);
}
