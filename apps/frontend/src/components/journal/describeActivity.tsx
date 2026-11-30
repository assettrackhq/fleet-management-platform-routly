import type { TFunction } from 'i18next';
import { Activity as ActivityIcon } from 'lucide-react';
import { type RecordDescriptor, RelatedChip } from '@/components/records';
import { RecordNotes, RecordTimeline } from '@/components/records/detail';
import { replayWindow, TrackReplay } from '@/components/replay';
import type { ActivityDetail } from '@/lib/api';
import { formatDuration } from '@/lib/formatters';
import { DATETIME_SECONDS, formatDateTime } from '@/lib/locale';

interface DescribeActivityOptions {
  /** What the activity type is called (`useEventTypeLabel`). */
  typeLabel: string;
  /** The moment a link asked the replay to open at. */
  focusAt?: string;
}

/**
 * An idle, a speeding stretch, a geofence visit: the interval's fields, and
 * the vehicle's track over it as the first tab. An interval still open
 * replays up to now.
 */
export function describeActivity(
  t: TFunction,
  activity: ActivityDetail,
  { typeLabel, focusAt }: DescribeActivityOptions
): RecordDescriptor {
  const window = replayWindow(activity.begin, activity.end ?? new Date().toISOString());
  const seconds = activity.end
    ? (Date.parse(activity.end) - Date.parse(activity.begin)) / 1000
    : null;
  const vehicleName = activity.Vehicle?.name ?? activity.vehicleId;

  return {
    icon: <ActivityIcon className="size-5" />,
    title: typeLabel,
    subtitle: `${vehicleName} · ${formatDateTime(new Date(activity.begin))}`,
    record: { type: 'activity', id: activity.id },
    sections: [
      {
        title: t('records.sections.general'),
        defaultOpen: true,
        fields: [
          {
            label: t('common.vehicle'),
            value: <RelatedChip type="vehicle" id={activity.vehicleId} label={vehicleName} />,
          },
          {
            label: t('common.driver'),
            value: activity.Driver && (
              <RelatedChip type="driver" id={activity.Driver.id} label={activity.Driver.name} />
            ),
          },
          { label: t('common.type'), value: typeLabel },
          {
            label: t('trips.start'),
            value: formatDateTime(new Date(activity.begin), DATETIME_SECONDS),
          },
          {
            label: t('trips.end'),
            value: activity.end
              ? formatDateTime(new Date(activity.end), DATETIME_SECONDS)
              : t('replay.ongoing'),
          },
          { label: t('common.duration'), value: seconds === null ? null : formatDuration(seconds) },
          {
            label: t('replay.severity'),
            value:
              activity.severity &&
              t(`alerts.severity.${activity.severity}` as 'alerts.severity.LOW', {
                defaultValue: activity.severity,
              }),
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
            vehicleId={activity.vehicleId}
            from={window.from}
            to={window.to}
            focusAt={focusAt ?? activity.begin}
          />
        ),
      },
      {
        id: 'timeline',
        label: t('records.timelineTitle'),
        render: () => <RecordTimeline type="activity" id={activity.id} />,
      },
      {
        id: 'notes',
        label: t('records.notesTitle'),
        render: () => <RecordNotes type="activity" id={activity.id} />,
      },
    ],
  };
}
