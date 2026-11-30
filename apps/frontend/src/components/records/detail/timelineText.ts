import type { TFunction } from 'i18next';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import type { RecordType, TimelineItem } from '@/lib/api';
import { useEventTypeLabel } from '@/lib/eventLabel';

/** What a record's creation is called, one key per record type. */
const LIFECYCLE_KEYS = {
  'report-template': 'reports.templateCreated',
  'event-type': 'records.timelineCreatedEventType',
  trip: 'records.timelineCreatedTrip',
  activity: 'records.timelineCreatedActivity',
  event: 'records.timelineCreatedEvent',
  'fuel-event': 'records.timelineCreatedFuelEvent',
  'maintenance-record': 'records.timelineCreatedMaintenance',
  vehicle: 'records.timelineCreatedVehicle',
  driver: 'records.timelineCreatedDriver',
} as const satisfies Record<RecordType, string>;

function momentText(
  item: TimelineItem,
  t: TFunction,
  eventTypeLabel: (type: string) => string
): string {
  if (item.moment === 'trip-start') return t('records.timelineTripStarted');
  if (item.moment === 'trip-end') return t('records.timelineTripEnded');
  if (item.moment === 'geofence-enter' || item.moment === 'geofence-exit') {
    const entered = item.moment === 'geofence-enter';
    if (!item.geofenceName) {
      return t(
        entered ? 'records.timelineGeofenceEnteredUnnamed' : 'records.timelineGeofenceLeftUnnamed'
      );
    }
    return t(entered ? 'records.timelineGeofenceEntered' : 'records.timelineGeofenceLeft', {
      name: item.geofenceName,
    });
  }
  if (item.moment === 'activity' && item.activityType) {
    const type = eventTypeLabel(item.activityType);
    if (!item.severity) return type;
    // Built at runtime; the cast names a real key so `t` still has a shape to
    // check, and `defaultValue` covers a severity the catalogue does not list.
    const severity = t(`alerts.severity.${item.severity}` as 'alerts.severity.LOW', {
      defaultValue: item.severity,
    });
    return t('records.timelineMomentActivity', { type, severity });
  }
  // A moment the API added since this build: its own words are better than none.
  return item.summary;
}

/**
 * The row's own words, built from the item's fields rather than read off the
 * API's `summary` — that one is English for consumers without a catalogue, and
 * it repeats the actor's name the row already prints beside the avatar. A
 * note is the exception: its text is the note itself.
 */
export function useTimelineText(type: RecordType): (item: TimelineItem) => string {
  const { t } = useTranslation();
  const eventTypeLabel = useEventTypeLabel();

  return useCallback(
    (item: TimelineItem) => {
      switch (item.kind) {
        case 'lifecycle':
          return t(LIFECYCLE_KEYS[type]);
        case 'change': {
          const fields = Object.keys(item.changes ?? {});
          return fields.length > 0
            ? t('records.timelineUpdatedFields', { fields: fields.join(', ') })
            : t('records.timelineChanged');
        }
        case 'moment':
          return momentText(item, t, eventTypeLabel);
        default:
          return item.summary;
      }
    },
    [eventTypeLabel, t, type]
  );
}
