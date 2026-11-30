import { Link } from '@tanstack/react-router';
import type { TFunction } from 'i18next';
import { Gauge } from 'lucide-react';
import { type RecordDescriptor, RelatedChip } from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import { replayWindow, TrackReplay } from '@/components/replay';
import { ONE_DECIMAL } from '@/lib/constants';
import { formatDuration } from '@/lib/formatters';
import { DATETIME_SECONDS, formatDateTime, formatNumber } from '@/lib/locale';
import { type FlatViolation, formatMagnitude, severityLabelKey } from '@/lib/violationFormat';
import { violationReplay } from './violationReplay';

/**
 * One violation from the log, as the panel draws it: what happened and what
 * it cost the score on Home, the track replayed at the moment on Map, and the
 * activity's history and notes. The violation is an activity, so expand opens
 * the activity's own page.
 */
export function describeViolation(t: TFunction, row: FlatViolation): RecordDescriptor {
  const window = replayWindow(row.dateTime, row.endTime);
  const vehicleName = row.vehicle.name ?? row.vehicle.id;
  const replay = row.tripId ? violationReplay(row) : null;
  return {
    icon: <Gauge className="size-5" />,
    title: row.criterion.name,
    subtitle: `${vehicleName} · ${formatDateTime(new Date(row.dateTime))}`,
    record: { type: 'activity', id: row.activityId },
    sections: [
      {
        title: t('records.sections.general'),
        defaultOpen: true,
        fields: [
          {
            label: t('common.vehicle'),
            value: <RelatedChip type="vehicle" id={row.vehicle.id} label={vehicleName} />,
          },
          {
            label: t('common.driver'),
            value: row.driver ? (
              <RelatedChip
                type="driver"
                id={row.driver.id}
                label={row.driver.name ?? t('common.unassigned')}
              />
            ) : (
              t('common.unassigned')
            ),
          },
          { label: t('replay.severity'), value: t(severityLabelKey(row.severity)) },
          {
            label: t('driving.start'),
            value: formatDateTime(new Date(row.dateTime), DATETIME_SECONDS),
          },
          {
            label: t('driving.end'),
            value: row.endTime && formatDateTime(new Date(row.endTime), DATETIME_SECONDS),
          },
          { label: t('common.duration'), value: formatDuration(row.durationSec) },
          { label: t('driving.magnitude'), value: formatMagnitude(row) },
          { label: t('driving.distance'), value: formatNumber(row.distanceKm, ONE_DECIMAL) },
          {
            label: t('trips.title'),
            value: replay && (
              <Link
                {...replay}
                className="text-sm text-foreground underline-offset-4 hover:text-accent hover:underline"
              >
                {t('driving.openTrip')}
              </Link>
            ),
          },
        ],
      },
      {
        title: t('recordTables.violations.scoreImpact'),
        defaultOpen: true,
        fields: [
          {
            label: t('recordTables.violations.pointsLost'),
            value: `−${formatNumber(row.cost, ONE_DECIMAL)}`,
          },
          { label: t('driving.weight'), value: formatNumber(row.weight, ONE_DECIMAL) },
        ],
      },
    ],
    tabs: [
      {
        id: 'map',
        label: t('replay.mapTab'),
        render: () => (
          <TrackReplay
            vehicleId={row.vehicle.id}
            from={window.from}
            to={window.to}
            focusAt={row.dateTime}
          />
        ),
      },
      {
        id: 'timeline',
        label: t('records.timelineTitle'),
        render: () => <RecordTimeline type="activity" id={row.activityId} />,
      },
      {
        id: 'notes',
        label: t('records.notesTitle'),
        render: () => <RecordNotes type="activity" id={row.activityId} />,
      },
    ],
  };
}
