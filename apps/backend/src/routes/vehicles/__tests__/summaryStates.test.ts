import type { FastifyInstance } from 'fastify';
import { describe, expect, it } from 'vitest';
import type { StateDisplay } from '../../../services/fleetStream/activeStates/index.js';
import { computeVehicleStatus, type PositionData } from '../helpers.js';
import { countStates } from '../summaryStates.js';

function display(
  slug: string,
  overrides: Partial<StateDisplay['display']> = {},
  stateMode: StateDisplay['stateMode'] = 'STATEFUL'
): StateDisplay {
  return {
    slug,
    name: slug,
    stateMode,
    display: {
      showOnMap: true,
      showInUnitList: true,
      color: null,
      icon: null,
      priority: 0,
      holdMinutes: 0,
      ...overrides,
    },
  };
}

const displays = new Map<string, StateDisplay>([
  ['moving', display('moving', { color: 'event-green', priority: 10 })],
  ['idling', display('idling', { color: 'event-yellow', priority: 20 })],
  ['parked', display('parked', { priority: 5 })],
  ['offline', display('offline', { color: 'event-red', priority: 100 })],
  ['door-open', display('door-open', { color: 'event-orange', priority: 40 })],
  ['map-only', display('map-only', { showInUnitList: false, priority: 50 })],
  ['harsh-brake', display('harsh-brake', { holdMinutes: 10, priority: 30 }, 'POINT')],
]);

function fakeFastify(open: Record<string, string[]>, lastEvents: Record<string, string>) {
  return {
    prisma: {
      activity: {
        findMany: async ({ where }: { where: { vehicleId: { in: string[] } } }) =>
          where.vehicleId.in.flatMap((vehicleId) =>
            (open[vehicleId] ?? []).map((type) => ({ vehicleId, type, begin: new Date() }))
          ),
      },
      $queryRaw: async () =>
        Object.entries(lastEvents).map(([vehicleId, type]) => ({
          vehicleId,
          id: `e-${vehicleId}`,
          type,
          timestamp: new Date(Date.now() - 60_000),
          data: null,
        })),
    },
  } as unknown as FastifyInstance;
}

describe('countStates', () => {
  it('counts each unit-list state in the legend order, zeros included', async () => {
    const counts = await countStates(
      fakeFastify({ b: ['door-open'], c: ['door-open', 'map-only'] }, { a: 'HARSH_BRAKE' }),
      [
        { id: 'a', status: 'moving' },
        { id: 'b', status: 'parked' },
        { id: 'c', status: 'offline' },
      ],
      displays
    );
    expect(counts.map((entry) => [entry.slug, entry.count])).toEqual([
      ['offline', 1],
      ['door-open', 2],
      ['harsh-brake', 1],
      ['idling', 0],
      ['moving', 1],
      ['parked', 1],
    ]);
    expect(counts[1]).toMatchObject({ name: 'door-open', color: 'event-orange' });
  });

  it('never counts a towed asset idling', async () => {
    // A trailer's tracker spliced into the tractor's ignition line: on, at rest.
    const position = {
      lat: 52.2,
      lon: 21,
      speed: 0,
      ignition: true,
      timestamp: new Date().toISOString(),
    } as unknown as PositionData;
    const counted = [
      { id: 't', status: computeVehicleStatus(position, { assetClass: 'UNPOWERED' }) },
      { id: 'p', status: computeVehicleStatus(position, { assetClass: 'POWERED' }) },
    ];
    const counts = await countStates(fakeFastify({}, {}), counted, displays);
    const count = (slug: string) => counts.find((entry) => entry.slug === slug)?.count;
    expect(count('idling')).toBe(1);
    expect(count('parked')).toBe(1);
  });

  it('answers nothing when no state is shown in the unit list', async () => {
    const hidden = new Map([['moving', display('moving', { showInUnitList: false })]]);
    expect(await countStates(fakeFastify({}, {}), [{ id: 'a', status: 'moving' }], hidden)).toEqual(
      []
    );
  });
});
