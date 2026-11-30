import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

/**
 * A glyph per kind of event.
 *
 * Shared by the alert feed and the timeline rather than written twice. The
 * version this replaces named six types the backend never emits — ENGINE_ON,
 * TAMPER_ALERT and friends — while missing trips, parking and refuelling, so
 * most rows fell through to a generic alert circle.
 *
 * An open record because the API's `EventType` is a plain string: the
 * configurable trigger engine can emit one this list has never heard of, and
 * the rows fall back to a circle rather than to nothing.
 */
export const EVENT_ICONS: Record<string, ComponentProps<typeof Ionicons>['name']> = {
  TRIP_START: 'play',
  TRIP_END: 'flag',
  SPEEDING_START: 'speedometer',
  SPEEDING_END: 'speedometer-outline',
  FUEL_FILL: 'water',
  FUEL_DRAIN: 'water-outline',
  IDLE_START: 'time',
  IDLE_END: 'time-outline',
  GEOFENCE_ENTER: 'enter',
  GEOFENCE_EXIT: 'exit',
  GEOFENCE_DWELL_MIN: 'timer-outline',
  GEOFENCE_DWELL_MAX: 'timer',
  GEOFENCE_SPEEDING: 'warning',
  HARSH_ACCELERATION: 'arrow-up',
  HARSH_BRAKING: 'arrow-down',
  HARSH_CORNERING: 'git-branch',
  DRIVER_CHANGED: 'person',
  STOP: 'hand-left',
  PARKING: 'car',
  ENGINE_HOURS: 'hourglass',
  LOW_FUEL: 'battery-half',
  // Document expiries surface as events through the alert pipeline too; without
  // an entry the timeline falls back to the generic circle.
  DOCUMENT_EXPIRING: 'document-text',
  DOCUMENT_EXPIRED: 'document-text',
};
