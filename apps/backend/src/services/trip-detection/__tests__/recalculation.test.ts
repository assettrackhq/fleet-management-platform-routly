import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { TripRecalculation } from '../recalculation.js';

const FROM = new Date('2026-10-10T00:00:00Z');
const TO = new Date('2026-10-11T00:00:00Z');

/** Ten minutes north at 60 km/h from 07:00, then parked with the ignition off. */
function telemetry(ignitionReported: boolean) {
  const base = new Date('2026-10-10T07:00:00Z').getTime();
  return Array.from({ length: 150 }, (_, i) => {
    const moving = i > 0 && i <= 60;
    return {
      ident: 'dev-1',
      timestamp: new Date(base + i * 10_000).toISOString(),
      lat: 59 + Math.min(i, 60) * 0.0015,
      lon: 18,
      altitude: 0,
      speed: moving ? 60 : 0,
      course: 0,
      satellites: 9,
      hdop: 1,
      ignition: ignitionReported && moving ? 1 : 0,
      gsm_signal: 20,
      battery_voltage: 4,
      external_voltage: 13,
      fuel_level: 0,
      mileage: 10,
    };
  });
}

function fakeFastify(vehicle: { assetClass: string }) {
  const rows = telemetry(vehicle.assetClass !== 'UNPOWERED');
  const deletedEvents: unknown[] = [];
  const createdEvents: Array<{ type: string }> = [];
  const createdTrips: Array<{
    vehicleId: string;
    startTime: Date;
    distance: number;
    ecoScore: unknown;
  }> = [];
  const tx = {
    $executeRaw: vi.fn(async () => 0),
    vehicle: { findUniqueOrThrow: async () => ({ organizationId: 'org-1' }) },
    event: {
      deleteMany: vi.fn(async (args: unknown) => {
        deletedEvents.push(args);
        return { count: 0 };
      }),
      findMany: vi.fn(async () => []),
      createMany: vi.fn(async ({ data }: { data: Array<{ type: string }> }) => {
        createdEvents.push(...data);
        return { count: data.length };
      }),
    },
    activity: {
      deleteMany: vi.fn(async () => ({ count: 0 })),
      findMany: vi.fn(async () => []),
      findFirst: vi.fn(async () => null),
      create: vi.fn(
        async ({
          data,
        }: {
          data: {
            vehicleId: string;
            begin: Date;
            distanceM: number;
            metrics: { ecoScore?: unknown };
          };
        }) => {
          createdTrips.push({
            vehicleId: data.vehicleId,
            startTime: data.begin,
            distance: data.distanceM / 1000,
            ecoScore: data.metrics.ecoScore,
          });
          return { id: '01900000-0000-7000-8000-000000000001' };
        }
      ),
    },
    tripDetail: { create: vi.fn(async () => ({})) },
  };
  const getRange = vi.fn(async (_ident: string, from: Date, to: Date) =>
    rows.filter((r) => {
      const t = new Date(r.timestamp).getTime();
      return t >= from.getTime() && t <= to.getTime();
    })
  );
  const fastify = {
    prisma: {
      vehicle: {
        findUnique: async () => ({
          deviceAssignments: [
            { device: { ident: 'dev-1', provider: null, providerDeviceId: null } },
          ],
          ownSensors: false,
          sensors: [],
          ...vehicle,
        }),
        findMany: async () => [{ id: 'v1', organizationId: 'org-1', groupId: null }],
      },
      group: { findMany: async () => [] },
      event: { findMany: async () => [] },
      activity: { findMany: async () => [] },
      recordNote: { groupBy: async () => [] },
      driverAssignment: { findMany: async () => [] },
      deviceAssignment: {
        findMany: async () => [
          { vehicleId: 'v1', beganAt: new Date(0), endedAt: null, device: { ident: 'dev-1' } },
        ],
      },
      analysisProfile: { findMany: async () => [] },
      $transaction: async (fn: (t: typeof tx) => unknown) => fn(tx),
    },
    telemetry: { getRange },
    log: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
  } as unknown as FastifyInstance;
  return { fastify, deletedEvents, createdEvents, createdTrips, getRange };
}

const running = {
  jobId: 'j1',
  vehicleId: 'v1',
  from: FROM.toISOString(),
  to: TO.toISOString(),
  state: 'running' as const,
  chunksDone: 0,
  chunksTotal: 4,
  eventsAdded: 0,
  eventsRemoved: 0,
  startedAt: FROM.toISOString(),
};

describe('TripRecalculation', () => {
  it('reads six hours before the period, writes only the period, and rebuilds the trip', async () => {
    const { fastify, createdEvents, createdTrips, deletedEvents, getRange } = fakeFastify({
      assetClass: 'POWERED',
    });
    const status = await new TripRecalculation(fastify).run('org-trip', { ...running });

    expect(status.state).toBe('done');
    expect(getRange).toHaveBeenCalledTimes(5);
    // Nothing was stored, so nothing is deleted; the trip is written once, for the whole period.
    expect(deletedEvents).toHaveLength(0);
    // A trip is an activity: no event rows stand for it, and its eco score rides on it.
    expect(createdEvents).toHaveLength(0);
    expect(typeof createdTrips[0].ecoScore).toBe('number');
    expect(createdTrips).toHaveLength(1);
    expect(createdTrips[0]).toMatchObject({
      vehicleId: 'v1',
      startTime: new Date('2026-10-10T07:00:10Z'),
    });
    expect(createdTrips[0].distance).toBeCloseTo(9.8, 0);
    expect(status).toMatchObject({ chunksDone: 4, eventsAdded: 1 });
  });

  it("does not read a trailer's stored ignition, which is 0 for never reported", async () => {
    const { fastify, createdTrips } = fakeFastify({ assetClass: 'UNPOWERED' });
    const status = await new TripRecalculation(fastify).run('org-trailer', { ...running });
    expect(status.state).toBe('done');
    expect(createdTrips).toHaveLength(1);
  });
});
