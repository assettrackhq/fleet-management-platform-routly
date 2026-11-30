export type { Geofence, GeofenceEvent } from './api';

import { GEOFENCE_CATEGORY_LABELS, type GeofenceEventType } from '@routly/shared';

export type { GeofenceEventType };

export { GEOFENCE_CATEGORY_LABELS };

export const GEOFENCE_EVENT_KEYS = {
  ENTER: 'zone.events.enter',
  EXIT: 'zone.events.exit',
  DWELL_MIN_ALERT: 'zone.events.leftTooSoon',
  DWELL_MAX_ALERT: 'zone.events.overstayed',
  SPEEDING_IN_ZONE: 'zone.events.speedingInside',
} as const satisfies Record<GeofenceEventType, string>;
