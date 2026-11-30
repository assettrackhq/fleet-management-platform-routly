import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NormalizedMessage } from '../../../types/index.js';
import type { RawMessage, TelemetryProvider } from '../../telemetry-providers/types.js';

/**
 * Telemetry from a device with no vehicle behind it is normalized, counted as
 * processed, written to storage, and then dropped before any calculator sees
 * it. Nothing logged that and no counter moved, so the fleet could be most of
 * the way unregistered while every dashboard stayed green.
 *
 * A tracker without a Vehicle row keeps driving and reporting, and produces
 * no trip, no idle period, no fuel event and no eco-score.
 */

vi.mock('../index.js', () => ({
  getDeviceIndex: vi.fn(async () => ({
    byDeviceId: new Map(),
    // One vehicle is registered; the tests send telemetry from it and others.
    byIdent: new Map([
      ['known-imei', { vehicleId: 'veh-1', organizationId: 'org-1', channelConfig: {} }],
    ]),
  })),
  syncVehicleIdents: vi.fn(async () => 0),
  saveEvents: vi.fn(async () => undefined),
  evaluateDynamicEventsBatch: vi.fn(async () => []),
}));

function normalized(ident: string, ts: number): NormalizedMessage {
  return {
    ident,
    timestamp: new Date(ts),
    lat: -6.8,
    lon: 39.28,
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
  } as NormalizedMessage;
}

function provider(): TelemetryProvider {
  return {
    id: 'test-provider',
    name: 'Test Provider',
    verifyAuth: () => null,
    parsePayload: (body: unknown) => body as RawMessage[],
    extractDeviceKey: (msg: RawMessage) => ({ ident: String(msg.ident) }),
    normalize: (msg: RawMessage) => normalized(String(msg.ident), Number(msg.timestamp)),
  } as unknown as TelemetryProvider;
}

const warn = vi.fn();
const unmatchedCounts: number[] = [];

function fastify(): FastifyInstance {
  return {
    log: { info: vi.fn(), warn, error: vi.fn(), debug: vi.fn() },
    telemetry: { insertBatch: vi.fn(async () => undefined) },
    // Ingestion reads the calculator ladder and the fleet's geofences now. This
    // test is about unmatched devices, so both come back empty — but they have
    // to be answerable, or the interval engine logs a failure and the warning
    // assertion below picks it up.
    prisma: {
      vehicle: { findMany: vi.fn(async () => []) },
      group: { findMany: vi.fn(async () => []) },
      geofence: { findMany: vi.fn(async () => []) },
      driverAssignment: { findMany: vi.fn(async () => []) },
      sensorMapping: { findMany: vi.fn(async () => []) },
      vehicleAccumulator: {
        findMany: vi.fn(async () => []),
        upsert: vi.fn(async () => ({})),
      },
      $transaction: vi.fn(async (operations: unknown[]) => operations),
      analysisProfile: { findMany: vi.fn(async () => []) },
      activity: { createMany: vi.fn(async () => ({ count: 0 })) },
    },
    // Sensor mappings are resolved through the cache, so the factory has to be
    // reachable — an unanswerable cache makes the engine log a failure and the
    // warning assertion below picks it up.
    cache: { getOrSet: vi.fn(async (_key: string, factory: () => Promise<unknown>) => factory()) },
    stateManager: {
      getStatesBatch: vi.fn(async () => new Map()),
      setStatesBatch: vi.fn(async () => undefined),
      batchDurableWrites: async <T>(fn: () => Promise<T>) => fn(),
    },
    metrics: {
      incWebhookMessages: vi.fn(),
      incWebhookStored: vi.fn(),
      incWebhookUnmatched: (n: number) => unmatchedCounts.push(n),
      incWebhookEvents: vi.fn(),
      observeWebhookDuration: vi.fn(),
      incWebhookErrors: vi.fn(),
    },
  } as unknown as FastifyInstance;
}

/** A fresh module, so the set of already-reported devices starts empty. */
async function freshPipeline() {
  vi.resetModules();
  return (await import('../processing.js')).runWebhookPipeline;
}

beforeEach(() => {
  warn.mockReset();
  unmatchedCounts.length = 0;
});

describe('telemetry from a device with no vehicle', () => {
  it('is counted apart from what was actually processed', async () => {
    const run = await freshPipeline();
    const result = await run(fastify(), provider(), [
      { ident: 'known-imei', timestamp: 1000 },
      { ident: 'stranger-1', timestamp: 1000 },
      { ident: 'stranger-2', timestamp: 1000 },
    ] as RawMessage[]);

    // `processed` counts all three, because all three were normalized and
    // stored. Two of them produced nothing at all, and that has to be visible.
    expect(result.processed).toBe(3);
    expect(result.unmatched).toBe(2);
    expect(unmatchedCounts).toEqual([2]);
  });

  it('reports nothing unmatched when every device is known', async () => {
    const run = await freshPipeline();
    const result = await run(fastify(), provider(), [
      { ident: 'known-imei', timestamp: 2000 },
    ] as RawMessage[]);

    expect(result.unmatched).toBe(0);
    expect(unmatchedCounts).toEqual([]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('names each unknown device once, not once per batch', async () => {
    const run = await freshPipeline();
    const app = fastify();

    await run(app, provider(), [{ ident: 'stranger-1', timestamp: 1000 }] as RawMessage[]);
    await run(app, provider(), [{ ident: 'stranger-1', timestamp: 2000 }] as RawMessage[]);
    await run(app, provider(), [{ ident: 'stranger-2', timestamp: 3000 }] as RawMessage[]);

    // Two devices, two warnings — a tracker reporting every ten seconds must
    // not drown the log in the same line.
    expect(warn).toHaveBeenCalledTimes(2);
    const idents = warn.mock.calls.map((call) => (call[0] as { ident: string }).ident);
    expect(idents).toEqual(['stranger-1', 'stranger-2']);
  });

  it('keeps counting the volume even after it has stopped warning', async () => {
    const run = await freshPipeline();
    const app = fastify();

    await run(app, provider(), [{ ident: 'stranger-1', timestamp: 1000 }] as RawMessage[]);
    await run(app, provider(), [{ ident: 'stranger-1', timestamp: 2000 }] as RawMessage[]);

    // The warning is once; the counter is every message, because the share of
    // telemetry going nowhere is the number that matters.
    expect(warn).toHaveBeenCalledTimes(1);
    expect(unmatchedCounts).toEqual([1, 1]);
  });
});
