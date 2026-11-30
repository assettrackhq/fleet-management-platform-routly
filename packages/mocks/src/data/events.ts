import type { EventResponse } from '@routly/shared';
import { faker } from '../seeded';
import { payloadFor } from './eventPayloads';
import { vehicles } from './fleet';
import { CENTER, id, iso } from './primitives';

/**
 * Recent events per vehicle, with the payloads the real calculators write.
 *
 * Every event carries a payload: with `data: {}` the demo would show a list of
 * names and clocks: no duration on an idle, no litres on a refuel, no distance
 * on a trip, and nothing at all on the timeline's metric line — which is most
 * of what a timeline is for. The shapes below are the ones
 * `apps/backend/src/services/calculators` emits, field for field, because every
 * screen reads them by name.
 *
 * A span event is stored end-first, as the calculators store it: `timestamp`
 * is when it finished and `data.startTimestamp` is when it began. Getting that
 * backwards here would make the demo disagree with production about which way
 * round time runs.
 */

/**
 * Weighted rather than uniform: a fleet produces far more trips and harsh
 * manoeuvres than it does fuel thefts, and a demo where every type appears
 * equally often reads as a fleet in permanent crisis.
 */
const EVENT_TYPES = [
  'TRIP_START',
  'TRIP_END',
  'TRIP_END',
  'SPEEDING_START',
  'SPEEDING_END',
  'HARSH_BRAKING',
  'HARSH_ACCELERATION',
  'HARSH_CORNERING',
  'IDLE_START',
  'IDLE_END',
  'STOP',
  'PARKING',
  'GEOFENCE_ENTER',
  'GEOFENCE_EXIT',
  'GEOFENCE_DWELL_MAX',
  'FUEL_FILL',
  'FUEL_DRAIN',
  'LOW_FUEL',
  'DRIVER_CHANGED',
];

/**
 * What needs an engine, a tank or a driver to happen at all.
 *
 * A towed asset has none of the three, so an idle, a refuel or a driver change
 * filed against a trailer is the tractor's event under the wrong asset — and
 * the demo is where somebody would read it and believe it. What is left is
 * derived from position, which a trailer's tracker reports like any other.
 */
const POWERED_ONLY = new Set([
  'IDLE_START',
  'IDLE_END',
  'FUEL_FILL',
  'FUEL_DRAIN',
  'LOW_FUEL',
  'DRIVER_CHANGED',
]);

const TOWED_EVENT_TYPES = EVENT_TYPES.filter((type) => !POWERED_ONLY.has(type));

export const events: EventResponse[] = vehicles.flatMap((v) =>
  Array.from({ length: faker.number.int({ min: 4, max: 11 }) }, () => {
    const type = faker.helpers.arrayElement(
      v.assetClass === 'UNPOWERED' ? TOWED_EVENT_TYPES : EVENT_TYPES
    );
    const at = faker.date.recent({ days: 14 });
    const lat = v.lastPosition?.lat ?? CENTER.lat;
    const lon = v.lastPosition?.lon ?? CENTER.lon;
    const { data, endTimestamp = null } = payloadFor(type, at, lat, lon);

    return {
      id: id('evt'),
      vehicleId: v.id,
      type,
      timestamp: iso(at),
      endTimestamp,
      lat,
      lon,
      data,
      createdAt: iso(at),
    };
  })
);
