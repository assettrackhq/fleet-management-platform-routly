import type { ruAlertNames } from '../ru/alertNames.js';

/** Alert type names in the analysis settings, keyed by the seeded slug; see the ru file. */
export const enAlertNames: Record<keyof typeof ruAlertNames, string> = {
  moving: 'Moving',
  idling: 'Idling',
  parked: 'Parked',
  offline: 'Offline',
  'in-geofence': 'In geofence',
  trip: 'Trip',
  parking: 'Parking',
  stop: 'Stop',
  speeding: 'Speeding',
  harsh_acceleration: 'Harsh acceleration',
  harsh_braking: 'Harsh braking',
  harsh_cornering: 'Harsh cornering',
  fuel_fill: 'Fuel fill',
  fuel_drain: 'Fuel drain',
  low_fuel: 'Low fuel',
  engine_hours: 'Engine hours',
  idle: 'Excessive idling',
  geofence_enter: 'Geofence entry',
  geofence_exit: 'Geofence exit',
  diagnostic_code: 'Diagnostic code',
  trip_start: 'Trip start',
  trip_end: 'Trip end',
  engine_overheat: 'Engine overheat',
};
