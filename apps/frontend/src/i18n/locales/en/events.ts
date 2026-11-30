import type { RuEvents } from '../ru/events.js';

/**
 * Event type names.
 *
 * Sentence case, like `analysisSettings.alertNames.*` and the rest of this
 * catalogue — `EventTypeLabels` in `@routly/shared` is Title Case because it
 * is the API's own name for the type, not this interface's.
 */
export const enEvents: RuEvents = {
  events: {
    ecoComponents: {
      fuel: 'Fuel',
      idling: 'Idling',
      harsh: 'Harsh',
      speeding: 'Speeding',
      rpm: 'RPM',
    },
    activities: {
      trip: 'Trip',
      speeding: 'Speeding',
      idle: 'Idling',
      parking: 'Parking',
      stop: 'Stop',
      'geofence-visit': 'Geofence visit',
      offline: 'Offline',
    },
    types: {
      TRIP_START: 'Trip start',
      TRIP_END: 'Trip end',
      SPEEDING_START: 'Speeding start',
      SPEEDING_END: 'Speeding end',
      FUEL_FILL: 'Fuel fill',
      FUEL_DRAIN: 'Fuel drain',
      IDLE_START: 'Idle start',
      IDLE_END: 'Idle end',
      GEOFENCE_ENTER: 'Geofence entry',
      GEOFENCE_EXIT: 'Geofence exit',
      GEOFENCE_DWELL_MIN: 'Below minimum dwell',
      GEOFENCE_DWELL_MAX: 'Above maximum dwell',
      GEOFENCE_SPEEDING: 'Speeding in zone',
      HARSH_ACCELERATION: 'Harsh acceleration',
      HARSH_BRAKING: 'Harsh braking',
      HARSH_CORNERING: 'Harsh cornering',
      DRIVER_CHANGED: 'Driver changed',
      STOP: 'Stop',
      PARKING: 'Parking',
      ENGINE_HOURS: 'Engine hours',
      LOW_FUEL: 'Low fuel',
      // No longer emitted; kept so stored history reads as something.
      TRIP: 'Trip',
      IDLE: 'Idle',
      SPEEDING: 'Speeding',
    },
    // Labels for `TriggerType`, used by the event type admin.
    triggerTypes: {
      THRESHOLD: 'Threshold',
      RANGE: 'Range',
      DURATION: 'Duration',
      GEOFENCE: 'Geofence',
      SENSOR_VALUE: 'Sensor value',
      SENSOR_LEAP: 'Sensor leap',
      DIGITAL_INPUT: 'Digital input',
      EXPRESSION: 'Expression',
    },
  },
};
