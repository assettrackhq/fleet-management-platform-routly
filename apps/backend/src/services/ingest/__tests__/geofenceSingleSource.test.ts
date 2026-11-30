import type { GeofenceData } from 'fleet-telematics-analytics';
import { describe, expect, it } from 'vitest';
import type { NormalizedMessage } from '../../../types/index.js';
import { geofenceCalculator } from '../../calculators/GeofenceCalculator.js';
import { evaluateDynamicEventsBatch } from '../dynamicEvents.batch.js';
import { makeConfig, makeFastify, makeMessage } from './statefulBatch.fakes.js';

/**
 * Geofence entry and exit reach the database from one producer (#279).
 *
 * Both producers run over the same drive — outside, into gf-1, out again — the
 * way ingest runs them: the geofence calculator, and the trigger engine over the
 * seeded `geofence_enter` / `geofence_exit` rows. Those rows are given gf-1 here,
 * the case the issue feared: as triggers they would record the crossing a
 * second time under the calculator's own type.
 */

// The zone the fake fastify serves to the trigger engine, with what the
// calculator also reads: alerts on, every day.
const depot: GeofenceData = {
  id: 'gf-1',
  name: 'Depot',
  type: 'CIRCLE',
  geometry: null,
  centerLat: 40,
  centerLon: -74,
  radius: 5000,
  category: 'DEPOT',
  speedLimit: null,
  alertOnEnter: true,
  alertOnExit: true,
  alertMinDwell: null,
  alertMaxDwell: null,
  activeStartTime: null,
  activeEndTime: null,
  activeDays: [0, 1, 2, 3, 4, 5, 6],
  applyToAll: true,
};

const drive = [
  makeMessage('2026-10-07T12:00:00Z', { lat: 41, lon: -74 }),
  makeMessage('2026-10-07T12:05:00Z', { lat: 40, lon: -74 }),
  makeMessage('2026-10-07T12:10:00Z', { lat: 40, lon: -74 }),
  makeMessage('2026-10-07T12:15:00Z', { lat: 41, lon: -74 }),
];

function calculatorTypes(messages: NormalizedMessage[]): string[] {
  let state: Record<string, unknown> = { insideGeofences: {}, geofences: [depot] };
  const types: string[] = [];
  for (const message of messages) {
    const result = geofenceCalculator.process(message, 'v1', state);
    types.push(...result.events.map((event) => event.type));
    state = result.newState;
  }
  return types;
}

const seededWithZone = (slug: string, mode: 'inside' | 'outside') =>
  makeConfig({
    id: `cfg-${slug}`,
    slug,
    name: slug,
    organizationId: null,
    domain: 'GEOFENCES',
    triggerType: 'GEOFENCE',
    isSystem: true,
    stateMode: 'POINT',
    effectiveTriggerConfig: { geofenceId: 'gf-1', mode },
  });

describe('one geofence crossing', () => {
  it('records exactly one entry and one exit', async () => {
    const { fastify } = makeFastify(
      [seededWithZone('geofence_enter', 'inside'), seededWithZone('geofence_exit', 'outside')],
      []
    );

    const dynamic = await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', drive]]));
    const types = [...calculatorTypes(drive), ...dynamic.map((event) => event.type)];

    expect(types.filter((type) => type === 'GEOFENCE_ENTER')).toHaveLength(1);
    expect(types.filter((type) => type === 'GEOFENCE_EXIT')).toHaveLength(1);
    // The one source is the calculator, whose events carry the dwell.
    expect(dynamic).toEqual([]);
  });

  it('still fires a custom GEOFENCE type watching that zone, once', async () => {
    const custom = makeConfig({
      id: 'cfg-depot-arrival',
      slug: 'depot_arrival',
      triggerType: 'GEOFENCE',
      stateMode: 'POINT',
      effectiveTriggerConfig: { geofenceId: 'gf-1', mode: 'inside' },
    });
    const { fastify } = makeFastify([custom], []);

    const dynamic = await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', drive]]));

    expect(dynamic.map((event) => event.type)).toEqual(['DEPOT_ARRIVAL']);
  });
});
