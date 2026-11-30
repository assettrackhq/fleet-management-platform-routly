import { TelemetryProvider as ProviderId } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { beforeAll, describe, expect, it } from 'vitest';
import type { WebhookBufferConfig } from '../../plugins/webhookBuffer/types.js';
import { registerProvider } from '../telemetry-providers/index.js';
import type {
  DeviceLookupKey,
  RawMessage,
  TelemetryProvider,
} from '../telemetry-providers/types.js';
import { FakeStreamRedis } from '../webhookBuffer/__tests__/fakeStreamRedis.js';
import { BufferQueue } from '../webhookBuffer/bufferQueue.js';
import { type PipelineRunner, WebhookWorker } from '../webhookWorker.js';

// Silent fastify stub: the worker only uses fastify.log.
const fakeFastify = {
  log: { info() {}, warn() {}, error() {}, debug() {} },
} as unknown as FastifyInstance;

// Minimal test provider so getProvider(...) resolves inside the worker. Device
// key precedence mirrors the real providers (providerDeviceId then ident).
class TestProvider implements TelemetryProvider {
  readonly id = ProviderId.generic;
  readonly name = 'Test Worker Provider';
  verifyAuth() {
    return null;
  }
  parsePayload(body: unknown): RawMessage[] | null {
    return Array.isArray(body) ? (body as RawMessage[]) : null;
  }
  extractDeviceKey(raw: RawMessage): DeviceLookupKey {
    return {
      providerDeviceId: raw['device.id'] ? String(raw['device.id']) : undefined,
      ident: typeof raw.ident === 'string' ? raw.ident : undefined,
    };
  }
  normalize(): null {
    return null;
  }
}

const provider = new TestProvider();

function makeConfig(overrides: Partial<WebhookBufferConfig> = {}): WebhookBufferConfig {
  return {
    enabled: true,
    streamKey: 'webhook:messages',
    consumerGroup: 'webhook-workers',
    consumerName: 'test-consumer',
    lockKey: 'webhook:worker:lock',
    lockTtlMs: 10000,
    readBatchSize: 256,
    blockMs: 0,
    reclaimMinIdleMs: 0,
    maxStreamLength: 0,
    ...overrides,
  };
}

describe('WebhookWorker', () => {
  beforeAll(() => {
    registerProvider(provider);
  });

  it('processes multiple entries in FIFO (receivedAt) order', async () => {
    const redis = new FakeStreamRedis();
    const config = makeConfig();
    const queue = new BufferQueue(redis, config.streamKey, config.consumerGroup);
    await queue.ensureGroup();

    // Append out of receivedAt order; worker must process oldest-first.
    await queue.append({
      messageId: 'later',
      provider: provider.id,
      receivedAt: 200,
      messages: [{ 'device.id': 'A', timestamp: 1 }],
    });
    await queue.append({
      messageId: 'earlier',
      provider: provider.id,
      receivedAt: 100,
      messages: [{ 'device.id': 'A', timestamp: 2 }],
    });

    const order: string[] = [];
    const recording: PipelineRunner = async (_f, _p, msgs) => {
      order.push(String((msgs[0] as RawMessage).timestamp));
    };
    const worker = new WebhookWorker(fakeFastify, config, redis, redis, recording);
    await worker.drainOnce();

    // earlier (ts:2) processed before later (ts:1) because receivedAt 100 < 200.
    expect(order).toEqual(['2', '1']);
  });

  it('acks a processed entry, so a second drain reads nothing', async () => {
    const redis = new FakeStreamRedis();
    const config = makeConfig();
    const queue = new BufferQueue(redis, config.streamKey, config.consumerGroup);
    await queue.ensureGroup();
    await queue.append({
      messageId: 'dup-1',
      provider: provider.id,
      receivedAt: 1,
      messages: [{ 'device.id': 'A', timestamp: 1 }],
    });

    let calls = 0;
    const counting: PipelineRunner = async () => {
      calls++;
    };
    const worker = new WebhookWorker(fakeFastify, config, redis, redis, counting);

    expect(await worker.drainOnce()).toBe(1);
    expect(redis.pendingIds()).toHaveLength(0);
    expect(await worker.drainOnce()).toBe(0);
    expect(calls).toBe(1);
  });

  it('at-least-once: a failed batch is left pending (not acked) for redelivery', async () => {
    const redis = new FakeStreamRedis();
    const config = makeConfig();
    const queue = new BufferQueue(redis, config.streamKey, config.consumerGroup);
    await queue.ensureGroup();
    await queue.append({
      messageId: 'fail-1',
      provider: provider.id,
      receivedAt: 1,
      messages: [{ 'device.id': 'A', timestamp: 1 }],
    });

    let attempts = 0;
    const flakyPipeline: PipelineRunner = async () => {
      attempts += 1;
      if (attempts === 1) throw new Error('boom');
    };
    const worker = new WebhookWorker(fakeFastify, config, redis, redis, flakyPipeline);

    await worker.drainOnce();
    // Not acked -> still pending.
    expect(redis.pendingIds()).toHaveLength(1);

    // Second drain reclaims the pending entry via XAUTOCLAIM (the production
    // path in drainOnce) — no cursor reset; second attempt succeeds + acks.
    await worker.drainOnce();
    expect(attempts).toBe(2);
    expect(redis.pendingIds()).toHaveLength(0);
  });

  it('drops poison (undecodable) entries by acking them', async () => {
    const redis = new FakeStreamRedis();
    const config = makeConfig();
    // Inject a raw undecodable entry directly via xadd (bypassing the queue's
    // serializer) so it surfaces with a null envelope.
    await redis.xgroup('CREATE', config.streamKey, config.consumerGroup, '$', 'MKSTREAM');
    await redis.xadd(config.streamKey, '*', 'payload', 'not-json');

    let pipelineCalls = 0;
    const pipeline: PipelineRunner = async () => {
      pipelineCalls += 1;
    };
    const worker = new WebhookWorker(fakeFastify, config, redis, redis, pipeline);
    await worker.drainOnce();

    expect(pipelineCalls).toBe(0);
    expect(redis.pendingIds()).toHaveLength(0); // poison acked + dropped
  });

  it('drops entries for an unknown provider', async () => {
    const redis = new FakeStreamRedis();
    const config = makeConfig();
    const queue = new BufferQueue(redis, config.streamKey, config.consumerGroup);
    await queue.ensureGroup();
    await queue.append({
      messageId: 'u-1',
      provider: 'no-such-provider',
      receivedAt: 1,
      messages: [{ timestamp: 1 }],
    });

    let calls = 0;
    const worker = new WebhookWorker(fakeFastify, config, redis, redis, async () => {
      calls += 1;
    });
    await worker.drainOnce();
    expect(calls).toBe(0);
    expect(redis.pendingIds()).toHaveLength(0);
  });
});
