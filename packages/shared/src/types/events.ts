import { z } from 'zod';

// ============================================
// Event Types
// ============================================

/**
 * Every event type the product can emit — the single vocabulary.
 *
 * Events reach the database from two producers: the dedicated calculators
 * (trips, idling, speeding, harsh driving, fuel, geofences), which emit paired
 * `*_START`/`*_END` events carrying distance, duration and speeds; and the
 * configurable trigger engine driven by `EventTypeConfig` rows, which emits one
 * event per configured slug.
 *
 * The two producers must not disagree. If the configurable engine emitted
 * `TRIP`, `IDLE` and `SPEEDING` for phenomena the calculators already report as
 * `TRIP_START` / `TRIP_END` and friends, a single trip would appear two or three
 * times in the feed — and this list, which every consumer reads, would know only
 * the calculators' half. Events with a type nothing in the app can name render
 * as a blank row.
 *
 * The calculators own the spans, because only their events carry the payload
 * reports and trip records are built from. `EVENT_TYPES_OWNED_BY_CALCULATORS`
 * below is what keeps the configurable engine from restating them.
 */
export const EventTypes = [
  'TRIP_START',
  'TRIP_END',
  'SPEEDING_START',
  'SPEEDING_END',
  'FUEL_FILL',
  'FUEL_DRAIN',
  'IDLE_START',
  'IDLE_END',
  'GEOFENCE_ENTER',
  'GEOFENCE_EXIT',
  'GEOFENCE_DWELL_MIN',
  'GEOFENCE_DWELL_MAX',
  'GEOFENCE_SPEEDING',
  'HARSH_ACCELERATION',
  'HARSH_BRAKING',
  'HARSH_CORNERING',
  'DRIVER_CHANGED',
  // Emitted only by the configurable engine — no calculator reports these, so
  // they add information rather than repeating it.
  'STOP',
  'PARKING',
  'ENGINE_HOURS',
  'LOW_FUEL',
] as const;

/**
 * Slugs whose events a dedicated calculator already produces, in a richer form.
 *
 * Their `EventTypeConfig` rows stay meaningful — they are how an operator tunes
 * the speeding threshold or the idle timeout, and the calculators read those
 * values. What the rows must not do is *also* emit an event of their own.
 */
const EVENT_TYPES_OWNED_BY_CALCULATORS: readonly string[] = [
  'trip',
  'idle',
  'speeding',
  // The geofence calculator records every crossing of every zone with entry or
  // exit alerts on, and these two rows are the types it writes against — their
  // name, severity and display. Evaluated as triggers too, a row given a zone
  // would record that zone's crossings a second time under the same type. A
  // single zone watched on its own condition is a custom GEOFENCE type.
  'geofence_enter',
  'geofence_exit',
  // HarshEventCalculator derives these from speed and heading, and ConfigLoader
  // hands it each row's threshold `value`. As triggers, the rows would also fire
  // on a tracker parameter of the same name and store the manoeuvre twice.
  'harsh_acceleration',
  'harsh_braking',
  'harsh_cornering',
  // FuelCalculator records fills and drains on the unit's fuel module; it reads
  // nothing from these rows, whose own fuel-level leap would record them again.
  'fuel_fill',
  'fuel_drain',
  // The diagnostics service writes one per fault code, from the vehicle's own report.
  'diagnostic_code',
];

/** True when the configurable engine must stay quiet and let a calculator report. */
export function isCalculatorOwnedSlug(slug: string): boolean {
  return EVENT_TYPES_OWNED_BY_CALCULATORS.includes(slug.toLowerCase());
}

/**
 * The `Event.type` a configured slug writes: `door-open` → `DOOR_OPEN`,
 * `low_fuel` → `LOW_FUEL`. Slugs are lowercase (custom ones hyphenated, seeded
 * ones underscored); event types are the UPPER_SNAKE codes of `EventTypes`.
 * Ingest writes with this and every reader that goes from a slug to its events
 * (alert rules, point holds, reports) looks them up with it, so the two agree.
 */
export function eventTypeOfSlug(slug: string): string {
  return slug.toUpperCase().replace(/-/g, '_');
}

/**
 * Types that exist in stored history but are no longer emitted.
 *
 * Suppressing the duplicate emission does not erase what was already written,
 * and for the period before the calculators began reporting trips these flat
 * events are the only record of them. They are deliberately kept out of
 * `EventTypes` — nothing should offer them as a choice — while labels and
 * colours still cover them so old rows stay readable.
 */
export const LEGACY_EVENT_TYPES = ['TRIP', 'IDLE', 'SPEEDING'] as const;

/**
 * Event type schema - accepts any string for dynamic event types
 * Known types are preserved for autocomplete
 */
export const EventTypeSchema = z.string();
export type EventType = string;

// ============================================
// Event Response Schema
// ============================================

export const EventTypeLabels: Record<string, string> = {
  TRIP_START: 'Trip Start',
  TRIP_END: 'Trip End',
  SPEEDING_START: 'Speeding Start',
  SPEEDING_END: 'Speeding End',
  FUEL_FILL: 'Fuel Fill',
  FUEL_DRAIN: 'Fuel Drain',
  IDLE_START: 'Idle Start',
  IDLE_END: 'Idle End',
  GEOFENCE_ENTER: 'Geofence Enter',
  GEOFENCE_EXIT: 'Geofence Exit',
  GEOFENCE_DWELL_MIN: 'Geofence Min Dwell',
  GEOFENCE_DWELL_MAX: 'Geofence Max Dwell',
  GEOFENCE_SPEEDING: 'Geofence Speeding',
  HARSH_ACCELERATION: 'Harsh Acceleration',
  HARSH_BRAKING: 'Harsh Braking',
  HARSH_CORNERING: 'Harsh Cornering',
  DRIVER_CHANGED: 'Driver Changed',
  STOP: 'Stop',
  PARKING: 'Parking',
  ENGINE_HOURS: 'Engine Hours',
  LOW_FUEL: 'Low Fuel',
  // No longer emitted; kept so stored history reads as something.
  TRIP: 'Trip',
  IDLE: 'Idle',
  SPEEDING: 'Speeding',
};

/** Label for a type, falling back to the raw constant rather than to nothing. */
export function eventTypeLabel(type: string): string {
  return EventTypeLabels[type] ?? type;
}

// ============================================
// Event Response Schema
// ============================================

export const EventResponseSchema = z.object({
  // Persisted events have UUIDv7 ids and replay by their natural keys.
  // Journal references can also identify a source-qualified interval.
  id: z.string().min(1),
  vehicleId: z.string().uuid(),
  type: EventTypeSchema,
  timestamp: z.string().datetime(),
  endTimestamp: z.string().datetime().nullable().optional(),
  lat: z.number().min(-90).max(90).nullable().optional(),
  lon: z.number().min(-180).max(180).nullable().optional(),
  data: z.record(z.string(), z.unknown()).default({}),
  createdAt: z.string().datetime(),
});

export type EventResponse = z.infer<typeof EventResponseSchema>;

// ============================================
// Event Query Parameters
// ============================================

const EventsQueryParamsSchema = z.object({
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(100).optional().default(20),
  vehicleId: z.string().uuid().optional(),
  type: EventTypeSchema.optional(),
  from: z.string().datetime().optional(),
  to: z.string().datetime().optional(),
});

// Input type (before defaults applied)
export type EventsQueryParamsInput = {
  page?: number;
  limit?: number;
  vehicleId?: string;
  type?: EventType;
  from?: string;
  to?: string;
};

export type EventsQueryParams = z.infer<typeof EventsQueryParamsSchema>;
