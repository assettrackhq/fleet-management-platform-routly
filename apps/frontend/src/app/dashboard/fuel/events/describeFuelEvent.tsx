import type { TFunction } from 'i18next';
import { Fuel } from 'lucide-react';
import {
  type RecordDescriptor,
  RecordFields,
  type RecordSection,
  RelatedChip,
} from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import { replayWindow, TrackReplay } from '@/components/replay';
import type { FuelEventRow } from '@/lib/api';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';
import { FuelLevelChart } from './FuelLevelChart';
import {
  drainTypeLabel,
  fuelLevelChange,
  fuelLevels,
  fuelPlace,
  fuelVolume,
} from './fuelEventFields';

/**
 * A fill or a drain from the events table, as the panel draws it: the row's
 * fields on Home, then its history, notes, and the track around it opening
 * at the moment. The row carries everything, so the panel opens on the press.
 */
export function describeFuelEvent(
  t: TFunction,
  row: FuelEventRow,
  typeLabel: string
): RecordDescriptor {
  const window = replayWindow(row.timestamp);
  const levels = fuelLevels(row);
  const sections: RecordSection[] = [
    {
      title: t('records.sections.general'),
      defaultOpen: true,
      fields: [
        {
          label: t('common.vehicle'),
          value: <RelatedChip type="vehicle" id={row.vehicleId} label={row.vehicleName} />,
        },
        { label: t('common.driver'), value: row.driverName },
        { label: t('common.type'), value: typeLabel },
        {
          label: t('common.time'),
          value: formatDateTime(new Date(row.timestamp), DATETIME_SECONDS),
        },
        { label: t('recordTables.fuel.volume'), value: fuelVolume(t, row) },
        { label: t('recordTables.fuel.level'), value: fuelLevelChange(t, row) },
        { label: t('recordTables.fuel.drainType'), value: drainTypeLabel(t, row) },
        { label: t('replay.coordinates'), value: fuelPlace(row) },
      ],
    },
  ];
  return {
    icon: <Fuel className="size-5" />,
    title: typeLabel,
    subtitle: `${row.vehicleName} · ${formatDateTime(new Date(row.timestamp))}`,
    record: { type: 'event', id: row.id },
    sections,
    home: () => (
      <>
        <RecordFields sections={sections} />
        <FuelLevelChart
          vehicleId={row.vehicleId}
          timestamp={row.timestamp}
          levelBefore={levels?.before}
          levelAfter={levels?.after}
        />
      </>
    ),
    tabs: [
      {
        id: 'timeline',
        label: t('records.timelineTitle'),
        render: () => <RecordTimeline type="fuel-event" id={row.id} />,
      },
      {
        id: 'notes',
        label: t('records.notesTitle'),
        render: () => <RecordNotes type="fuel-event" id={row.id} />,
      },
      {
        id: 'map',
        label: t('replay.mapTab'),
        render: () => (
          <TrackReplay
            vehicleId={row.vehicleId}
            from={window.from}
            to={window.to}
            focusAt={row.timestamp}
          />
        ),
      },
    ],
  };
}
