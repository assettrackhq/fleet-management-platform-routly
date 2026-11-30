import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import type { NormalizedMessage } from '../../../types/index.js';
import type { RawMessage, TelemetryProvider } from '../../telemetry-providers/types.js';

// Mock the webhookHelpers module: getDeviceIndex / syncVehicleIdents / saveEvents
// are not under test here. normalizeMessages and processEvents are local to
// webhookProcessing.ts, so they still run for real (with an empty device index,
// processEvents short-circuits because no message resolves to a vehicle).
vi.mock('../index.js', () => ({
  getDeviceIndex: vi.fn(async () => ({
    byDeviceId: new Map(),
    byIdent: new Map(),
  })),
  syncVehicleIdents: vi.fn(async () => 0),
  saveEvents: vi.fn(async () => undefined),
  evaluateDynamicEventsBatch: vi.fn(async () => []),
}));

function makeNormalized(deviceId: string, ts: number): NormalizedMessage {
  return {
    deviceId,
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
  };
}

function makeProvider(): TelemetryProvider {
  return {
    id: 'test-provider',
    name: 'Test Provider',
    verifyAuth: () => null,
    parsePayload: (body: unknown) => body as RawMessage[],
    extractDeviceKey: (msg: RawMessage) => ({
      providerDeviceId: String(msg.deviceId),
    }),
    normalize: (msg: RawMessage) => makeNormalized(String(msg.deviceId), Number(msg.timestamp)),
  } as unknown as TelemetryProvider;
}

interface MetricCalls {
  stored: number[];
  messages: number[];
  errors: string[];
}

function makeFastify(metricCalls: MetricCalls, insertShouldThrow: boolean) {
  return {
    log: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
    telemetry: {
      insertBatch: vi.fn(async () => {
        if (insertShouldThrow) throw new Error('clickhouse down');
      }),
    },
    stateManager: { batchDurableWrites: async <T>(fn: () => Promise<T>) => fn() },
    metrics: {
      incWebhookMessages: (n: number) => metricCalls.messages.push(n),
      incWebhookStored: (n: number) => metricCalls.stored.push(n),
      incWebhookUnmatched: vi.fn(),
      incWebhookEvents: vi.fn(),
      observeWebhookDuration: vi.fn(),
      incWebhookErrors: (stage: string) => metricCalls.errors.push(stage),
    },
  } as unknown as FastifyInstance;
}

describe('runWebhookPipeline stored-metric accounting (BUG #10)', () => {
  it('records stored=0 when the telemetry insert fails', async () => {
    const { runWebhookPipeline } = await import('../processing.js');
    const metricCalls: MetricCalls = { stored: [], messages: [], errors: [] };
    const fastify = makeFastify(metricCalls, /* insertShouldThrow */ true);

    const messages: RawMessage[] = [{ deviceId: 'dev-fail', timestamp: 1000 }];
    const result = await runWebhookPipeline(fastify, makeProvider(), messages);

    // Response and metric must agree: nothing was persisted.
    expect(result.stored).toBe(0);
    expect(metricCalls.stored).toEqual([0]);
    expect(metricCalls.errors).toContain('storage');
  });

  it('records the real stored count on a successful insert', async () => {
    const { runWebhookPipeline } = await import('../processing.js');
    const metricCalls: MetricCalls = { stored: [], messages: [], errors: [] };
    const fastify = makeFastify(metricCalls, /* insertShouldThrow */ false);

    const messages: RawMessage[] = [{ deviceId: 'dev-ok', timestamp: 2000 }];
    const result = await runWebhookPipeline(fastify, makeProvider(), messages);

    expect(result.stored).toBe(1);
    expect(metricCalls.stored).toEqual([1]);
    expect(metricCalls.errors).not.toContain('storage');
  });
});
