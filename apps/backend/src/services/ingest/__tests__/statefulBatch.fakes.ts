import type { FastifyInstance } from 'fastify';
import { vi } from 'vitest';
import type { NormalizedMessage } from '../../../types/index.js';
import type { MergedEventConfig } from '../../events/eventConfigTypes.js';

/** Fakes for driving `evaluateDynamicEventsBatch` without Redis or Postgres. */

interface Recorded {
  created: Array<{
    organizationId: string;
    vehicleId: string;
    type: string;
    begin: Date;
    end?: Date | null;
    metrics?: Record<string, unknown>;
  }>;
  updated: Array<{ id: string; end: Date }>;
  persistedStates: Array<{ calculatorName: string; state: Record<string, unknown> }>;
}

export function makeMessage(
  ts: string,
  overrides: Partial<NormalizedMessage> = {}
): NormalizedMessage {
  return {
    deviceId: 'dev-1',
    timestamp: new Date(ts),
    lat: 40,
    lon: -74,
    altitude: null,
    speed: 0,
    course: null,
    satellites: null,
    hdop: null,
    positionValid: true,
    ignition: true,
    movement: null,
    gsmSignal: null,
    batteryVoltage: null,
    externalVoltage: null,
    fuelLevel: null,
    mileage: null,
    rawData: {},
    ...overrides,
  };
}

export function makeConfig(overrides: Partial<MergedEventConfig> = {}): MergedEventConfig {
  return {
    id: 'cfg-1',
    slug: 'overspeed',
    name: 'Overspeed',
    organizationId: null,
    domain: 'GENERAL',
    triggerType: 'THRESHOLD',
    triggerConfig: {},
    outputConfig: {},
    severity: 'LOW',
    isActive: true,
    isSystem: false,
    stateMode: 'STATEFUL',
    display: {
      showOnMap: true,
      showInUnitList: true,
      priority: 0,
      holdMinutes: 0,
    },
    isEnabled: true,
    effectiveTriggerConfig: { field: 'speed', operator: 'gt', value: 90 },
    ...overrides,
  };
}

export function makeFastify(
  configs: MergedEventConfig[],
  openRows: Array<{ id: string; type: string; begin?: Date }>
) {
  const recorded: Recorded = { created: [], updated: [], persistedStates: [] };
  const fastify = {
    log: { warn: vi.fn(), debug: vi.fn() },
    eventConfig: {
      getAllMergedConfigsForVehicles: vi.fn(async (ids: string[]) => {
        const map = new Map<string, MergedEventConfig[]>();
        for (const id of ids) map.set(id, configs);
        return map;
      }),
    },
    geofenceConfig: {
      loadGeofencesForVehicles: vi.fn(async (ids: string[]) => {
        const map = new Map<string, unknown[]>();
        for (const id of ids) {
          map.set(id, [
            {
              id: 'gf-1',
              type: 'CIRCLE',
              centerLat: 40,
              centerLon: -74,
              radius: 5000,
              geometry: null,
            },
          ]);
        }
        return map;
      }),
    },
    stateManager: {
      getStatesBatch: vi.fn(async () => new Map()),
      setStatesBatch: vi.fn(
        async (updates: Array<{ calculatorName: string; state: Record<string, unknown> }>) => {
          recorded.persistedStates.push(...updates);
        }
      ),
    },
    prisma: {
      // The vehicle's tenant: an activity row now carries `organizationId`.
      vehicle: {
        findMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) =>
          where.id.in.map((id) => ({ id, organizationId: 'org-1' }))
        ),
      },
      activity: {
        findMany: vi.fn(async () =>
          openRows.map((row) => ({ id: row.id, vehicleId: 'v1', type: row.type, begin: row.begin }))
        ),
        createMany: vi.fn(async ({ data }: { data: Recorded['created'] }) => {
          recorded.created.push(...data);
          return { count: data.length };
        }),
      },
      // The closes are one statement: ids, then the end each is written with.
      $executeRaw: vi.fn(async ({ values }: { values: [string[], Date[]] }) => {
        const [ids, ends] = values;
        ids.forEach((id, at) => recorded.updated.push({ id, end: ends[at] }));
        return ids.length;
      }),
    },
  } as unknown as FastifyInstance;
  return { fastify, recorded };
}
