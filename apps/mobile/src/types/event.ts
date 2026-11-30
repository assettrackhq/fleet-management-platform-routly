export type { AppNotification, Event } from './api';

import type { EventType, NotificationSeverity } from '@routly/shared';

export type { EventType, NotificationSeverity };

export const EVENT_TYPE_KEYS: Record<string, string> = {
  TRIP_START: 'alerts.types.tripStarted',
  TRIP_END: 'alerts.types.tripEnded',
  SPEEDING_START: 'alerts.types.speedingStarted',
  SPEEDING_END: 'alerts.types.speedingEnded',
  FUEL_FILL: 'alerts.types.refuel',
  FUEL_DRAIN: 'alerts.types.fuelDrain',
  IDLE_START: 'alerts.types.idlingStarted',
  IDLE_END: 'alerts.types.idlingEnded',
  GEOFENCE_ENTER: 'alerts.types.zoneEntered',
  GEOFENCE_EXIT: 'alerts.types.zoneLeft',
  GEOFENCE_DWELL_MIN: 'alerts.types.zoneLeftTooSoon',
  GEOFENCE_DWELL_MAX: 'alerts.types.zoneOverstayed',
  GEOFENCE_SPEEDING: 'alerts.types.zoneSpeeding',
  HARSH_ACCELERATION: 'alerts.types.harshAcceleration',
  HARSH_BRAKING: 'alerts.types.harshBraking',
  HARSH_CORNERING: 'alerts.types.harshCornering',
  DRIVER_CHANGED: 'alerts.types.driverChanged',
  STOP: 'alerts.types.stop',
  PARKING: 'alerts.types.parking',
  ENGINE_HOURS: 'alerts.types.engineHours',
  LOW_FUEL: 'alerts.types.lowFuel',
};

export interface EventsQueryParams {
  page?: number;
  limit?: number;
  vehicleId?: string;
  type?: EventType;
  types?: string;
  from?: string;
  to?: string;
}

export interface NotificationsQueryParams {
  limit?: number;
  /** The previous page's `nextCursor`. */
  cursor?: string;
  isRead?: boolean;
  severity?: NotificationSeverity;
}
