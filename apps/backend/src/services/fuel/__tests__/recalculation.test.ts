import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { FuelRecalculation } from '../recalculation.js';

const FROM = new Date('2026-10-10T00:00:00Z');
const TO = new Date('2026-10-11T00:00:00Z');

/** A siphon at 06:30: four flat readings, then 2 L every ten seconds. */
function telemetry() {
  const base = new Date('2026-10-10T06:30:00Z').getTime();
  const levels = [100, 100, 100, 100, 98, 96, 94, 92, 90, 90, 90, 90, 90, 90];
  return levels.map((fuel, i) => ({
    ident: 'dev-1',
    timestamp: new Date(base + i * 10_000).toISOString(),
    lat: 1,
    lon: 1,
    altitude: 0,
    speed: 0,
    course: 0,
    satellites: 9,
    hdop: 1,
    ignition: 0,
    gsm_signal: 20,
    battery_voltage: 4,
    external_voltage: 13,
    fuel_level: fuel,
    mileage: 10,
  }));
}

function fakeFastify() {
  const rows = telemetry();
  const deleted: unknown[] = [];
  const created: Array<{ type: string }> = [];
  const tx = {
    $executeRaw: vi.fn(async () => 0),
    event: {
      deleteMany: vi.fn(async (args: unknown) => {
        deleted.push(args);
        return { count: 1 };
      }),
      createMany: vi.fn(async ({ data }: { data: Array<{ type: string }> }) => {
        created.push(...data);
        return { count: data.length };
      }),
    },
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
        findUniqueOrThrow: async () => ({ organizationId: 'org-1' }),
        findUnique: async () => ({
          deviceAssignments: [
            { device: { ident: 'dev-1', provider: null, providerDeviceId: null } },
          ],
          assetClass: 'POWERED',
        }),
        findMany: async () => [{ id: 'v1', organizationId: 'org-1', groupId: null }],
      },
      group: { findMany: async () => [] },
      deviceAssignment: {
        findMany: async () => [
          { vehicleId: 'v1', beganAt: new Date(0), endedAt: null, device: { ident: 'dev-1' } },
        ],
      },
      analysisProfile: { findMany: async () => [] },
      $transaction: async (fn: (t: typeof tx) => unknown) => fn(tx),
    },
    telemetry: { getRange },
    log: { error: vi.fn(), warn: vi.fn() },
  } as unknown as FastifyInstance;
  return { fastify, deleted, created, getRange };
}

describe('FuelRecalculation', () => {
  it('replays the period in six-hour chunks, replacing only the chunks that read telemetry', async () => {
    const { fastify, created, deleted, getRange } = fakeFastify();
    const job = new FuelRecalculation(fastify);
    const status = await job.run('org-run', {
      jobId: 'j1',
      vehicleId: 'v1',
      from: FROM.toISOString(),
      to: TO.toISOString(),
      state: 'running',
      chunksDone: 0,
      chunksTotal: 4,
      eventsAdded: 0,
      eventsRemoved: 0,
      startedAt: FROM.toISOString(),
    });

    expect(status.state).toBe('done');
    // A six-hour lead-in before the period, then its four chunks.
    expect(getRange).toHaveBeenCalledTimes(5);
    // Only 06:00–12:00 holds telemetry; the other three chunks read nothing and keep what they hold.
    expect(deleted).toHaveLength(1);
    expect(created.map((e) => e.type)).toEqual(['FUEL_DRAIN']);
    expect(status).toMatchObject({ chunksDone: 4, eventsAdded: 1, eventsRemoved: 1 });
  });

  it('runs one recalculation per organisation at a time, and frees the slot after', async () => {
    const { fastify } = fakeFastify();
    const job = new FuelRecalculation(fastify);

    const first = await job.start('org-busy', 'v1', FROM, TO);
    const second = await job.start('org-busy', 'v1', FROM, TO);
    expect(first.started).toBe(true);
    expect(second).toMatchObject({ started: false, reason: 'busy' });
    expect((await job.start('org-other', 'v1', FROM, TO)).started).toBe(true);

    await vi.waitFor(async () => expect((await job.status('org-busy'))?.state).toBe('done'));
    expect((await job.start('org-busy', 'v1', FROM, TO)).started).toBe(true);
  });
});
