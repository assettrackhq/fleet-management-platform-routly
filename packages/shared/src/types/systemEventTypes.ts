/**
 * The event types every installation ships with, by slug, as
 * `apps/backend/prisma/seed/eventCategories.ts` seeds them.
 *
 * The seed holds the definitions; this is only the vocabulary, so the clients
 * can name the shipped types without reading the backend. A backend test pins
 * this list to the seed, and the frontend's alert labels are checked against
 * it, so a type added to one side and not the other fails a test rather than
 * reaching a screen as its fallback label.
 *
 * Two dialects live here on purpose. The vehicle states (`in-geofence`) are
 * dash-cased, as their migration seeded them; every other type is snake-cased.
 * Note `idling`, the state of standing with the engine on, and `idle`, the
 * engine event that measures how long it lasted: two types, not one spelling.
 */
export const SYSTEM_EVENT_TYPE_SLUGS = [
  // states
  'moving',
  'idling',
  'parked',
  'offline',
  'in-geofence',
  // trips
  'trip',
  'parking',
  'stop',
  // driving
  'speeding',
  'harsh_acceleration',
  'harsh_braking',
  'harsh_cornering',
  // fuel
  'fuel_fill',
  'fuel_drain',
  'low_fuel',
  // engine
  'engine_hours',
  'idle',
  // geofences
  'geofence_enter',
  'geofence_exit',
  // diagnostics
  'diagnostic_code',
] as const;

export type SystemEventTypeSlug = (typeof SYSTEM_EVENT_TYPE_SLUGS)[number];
