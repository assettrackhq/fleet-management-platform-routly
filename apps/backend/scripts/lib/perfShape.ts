/** How big the perf fleet is. One place, so a ratio changes in one line. */
export const PERF = {
  seed: 20261021,
  orgs: 5,
  vehiclesPerOrg: 100,
  usersPerOrg: 5,
  groupsPerOrg: 5,
  driversPerOrg: 60,
  days: 90,
  tripsPerVehicleDay: 4,
  stopsPerVehicleDay: 4,
  eventsPerVehicleDay: 8,
  /** Share of vehicle-days that raise an alert, and its notification. */
  alertRate: 0.5,
  /** Share of vehicle-days that log a maintenance record. */
  maintenanceRate: 0.05,
  auditPerOrg: 10_000,
  /** Every Nth vehicle gets a device and Postgres telemetry. */
  telemetryEveryNth: 10,
  telemetryStepMinutes: 5,
  /** Prefix on every id, slug and ident, so a re-run removes only its own rows. */
  prefix: 'perf',
} as const;

export const EVENT_TYPES = [
  'IGNITION_ON',
  'IGNITION_OFF',
  'HARSH_BRAKING',
  'SPEEDING',
  'GEOFENCE_ENTER',
  'GEOFENCE_EXIT',
  'FUEL_FILL',
  'FUEL_DRAIN',
] as const;
