import { faker, id, iso } from '../data';

/** Event types, with the trigger each one carries. */

/**
 * The domain of each group of types below, by the index the definitions use.
 * `driver-behaviour` has no seeded twin and is the demo's own.
 */
const DOMAINS = ['ECO_DRIVING', 'TRIPS', 'FUEL', 'GEOFENCES', 'GENERAL', 'ECO_DRIVING'] as const;
// Six ids and dates are still drawn here, though no categories are kept, so
// every later id and date in the demo does not move.
for (let i = 0; i < DOMAINS.length; i += 1) {
  id('cat');
  faker.date.past({ years: 1 });
}

/**
 * Slugs as the backend seeds them (`SYSTEM_EVENT_TYPE_SLUGS`); the analysis
 * settings label an alert by its slug, so a demo-only spelling reads as a
 * fallback. `trip_start`, `trip_end` and `engine_overheat` have no seeded
 * twin and are the demo's own, spelled the same way.
 */
const ET_DEFS: [string, string, string, string, number][] = [
  ['Speeding', 'speeding', 'THRESHOLD', 'HIGH', 0],
  ['Harsh braking', 'harsh_braking', 'THRESHOLD', 'MEDIUM', 0],
  ['Harsh acceleration', 'harsh_acceleration', 'THRESHOLD', 'MEDIUM', 0],
  ['Harsh cornering', 'harsh_cornering', 'THRESHOLD', 'MEDIUM', 0],
  ['Trip start', 'trip_start', 'THRESHOLD', 'LOW', 1],
  ['Trip end', 'trip_end', 'THRESHOLD', 'LOW', 1],
  ['Fuel fill', 'fuel_fill', 'SENSOR_LEAP', 'LOW', 2],
  ['Fuel drain', 'fuel_drain', 'SENSOR_LEAP', 'CRITICAL', 2],
  ['Excessive idling', 'idle', 'DURATION', 'LOW', 5],
  ['Geofence enter', 'geofence_enter', 'GEOFENCE', 'LOW', 3],
  ['Geofence exit', 'geofence_exit', 'GEOFENCE', 'LOW', 3],
  ['Engine overheat', 'engine_overheat', 'THRESHOLD', 'HIGH', 4],
];
/**
 * What each alert actually measures, in the shape its trigger type has in
 * `@routly/shared` — the one the API stores and Event setup edits, so the demo
 * opens every type in its form with the fields filled in.
 *
 * These were once all `{}`, and then a vocabulary of the mock's own
 * (`speedLimitKmh`, `minLiters`) that no trigger type reads.
 */
const ET_TRIGGERS: Record<string, Record<string, unknown>> = {
  speeding: { field: 'speed', operator: 'gt', value: 90, unit: 'km/h' },
  // As seeded: harsh `value` is the calculator's threshold; harsh and fuel never fire alone.
  harsh_braking: { field: 'deceleration', operator: 'gt', value: 3.0, unit: 'm/s²' },
  harsh_acceleration: { field: 'acceleration', operator: 'gt', value: 2.5, unit: 'm/s²' },
  harsh_cornering: { field: 'lateral_acceleration', operator: 'gt', value: 2.0, unit: 'm/s²' },
  trip_start: { field: 'speed', operator: 'gte', value: 3, unit: 'km/h' },
  trip_end: { field: 'speed', operator: 'lt', value: 3, unit: 'km/h' },
  fuel_fill: { sensor: 'fuel_level', direction: 'increase', minChange: 10, maxInterval: 300 },
  fuel_drain: { sensor: 'fuel_level', direction: 'decrease', minChange: 10, maxInterval: 300 },
  idle: { condition: { field: 'movement', operator: 'eq', value: 0 }, minDuration: 300 },
  // `geofence_enter` / `geofence_exit` watch no zone: the geofence calculator
  // writes them, as the seeded system types ship, so they take the `{}` default.
  engine_overheat: { field: 'engine_temperature', operator: 'gt', value: 105, unit: '°C' },
};

/**
 * What each type captures at its moment (#267): the sensors an operator
 * would want beside a harsh brake, a fill or an overheat.
 */
const ET_SENSORS: Record<string, string[]> = {
  harsh_braking: ['speed', 'load_weight', 'rpm'],
  harsh_acceleration: ['speed', 'rpm'],
  harsh_cornering: ['speed', 'load_weight'],
  fuel_fill: ['fuel_level', 'mileage'],
  fuel_drain: ['fuel_level', 'mileage', 'ignition'],
  engine_overheat: ['engine_temperature', 'rpm'],
  'door-open': ['temperature', 'cargo_door'],
};

const outputOf = (slug: string) => ({ sensors: ET_SENSORS[slug] ?? [] });

const seededTypes = ET_DEFS.map(([name, slug, triggerType, severity, domainIdx]) => {
  return {
    id: id('ety'),
    organizationId: null,
    domain: DOMAINS[domainIdx],
    name,
    slug,
    description: null,
    triggerType,
    triggerConfig: ET_TRIGGERS[slug] ?? {},
    outputConfig: outputOf(slug),
    severity,
    isSystem: true,
    isActive: true,
    displayConfig: null as Record<string, unknown> | null,
    createdAt: iso(faker.date.past({ years: 1 })),
    updatedAt: iso(new Date()),
  };
});

/** Fixed, not drawn: a row built from the seeded faker would move every later draw. */
const FIXED_AT = '2026-01-15T08:00:00.000Z';

function stateType(
  fixedId: string,
  domainIdx: number,
  name: string,
  slug: string,
  description: string,
  triggerType: string,
  triggerConfig: Record<string, unknown>,
  displayConfig: Record<string, unknown>,
  stateMode: 'STATEFUL' | 'POINT' = 'STATEFUL'
) {
  return {
    id: fixedId,
    organizationId: null,
    domain: DOMAINS[domainIdx],
    name,
    slug,
    description: description as string | null,
    triggerType,
    triggerConfig,
    outputConfig: outputOf(slug),
    severity: 'LOW',
    isSystem: true,
    isActive: true,
    stateMode,
    displayConfig: displayConfig as Record<string, unknown> | null,
    createdAt: FIXED_AT,
    updatedAt: FIXED_AT,
  };
}

/**
 * The states the live board shows beside the derived ones, so Event setup
 * lists what the map draws (see `liveStates.ts`). Display settings as the
 * migration seeds in-geofence; the door is the configured interval, the panic
 * button the configured POINT event that holds.
 */
const stateTypes = [
  stateType(
    'ety_demo_door_open',
    4,
    'Door open',
    'door-open',
    'A cargo door is open, read from digital input 2.',
    'DIGITAL_INPUT',
    { inputNumber: 2, triggerOn: 'on' },
    {
      showOnMap: true,
      showInUnitList: true,
      color: 'event-orange',
      icon: 'door-open',
      priority: 40,
    }
  ),
  stateType(
    'ety_demo_in_geofence',
    3,
    'In geofence',
    'in-geofence',
    'The vehicle is inside a geofence.',
    'GEOFENCE',
    {},
    { showOnMap: true, showInUnitList: true, color: 'event-indigo', icon: 'map-pin', priority: 30 }
  ),
  stateType(
    'ety_demo_panic_button',
    4,
    'Panic button',
    'panic-button',
    'The driver pressed the panic button, read from digital input 3. Held for 15 minutes.',
    'DIGITAL_INPUT',
    { inputNumber: 3, triggerOn: 'on' },
    {
      showOnMap: true,
      showInUnitList: true,
      color: 'event-purple',
      icon: 'alert',
      priority: 60,
      holdMinutes: 15,
    },
    'POINT'
  ),
];

/** Appended after the seeded list, so every seeded id and date stays where it was. */
export const eventTypes = [...seededTypes, ...stateTypes];
