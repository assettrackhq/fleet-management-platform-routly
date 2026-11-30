import { EventEmitter } from 'node:events';
import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventConfigService } from '../EventConfigService.js';
import {
  announceEventConfigChange,
  EVENT_CONFIG_CHANNEL,
  listenForEventConfigChanges,
} from '../eventConfigInvalidation.js';
import { createEventType, createMockPrisma } from './fixtures.js';

/** A Redis whose PUBLISH reaches every connection `duplicate()` handed out. */
function fakeRedis() {
  const subscribers: EventEmitter[] = [];
  const redis = {
    publish: vi.fn(async (channel: string, message: string) => {
      for (const sub of subscribers) sub.emit('message', channel, message);
      return subscribers.length;
    }),
    duplicate: () => {
      const sub = Object.assign(new EventEmitter(), {
        subscribe: vi.fn(async () => 1),
        quit: vi.fn(async () => 'OK'),
      });
      subscribers.push(sub);
      return sub;
    },
  };
  return { redis, subscribers };
}

function instance(redis: unknown, prisma = createMockPrisma()) {
  const eventConfig = new EventConfigService(prisma as never);
  const log = { warn: vi.fn() };
  const fastify = { redis, eventConfig, log } as unknown as FastifyInstance;
  return { fastify, eventConfig, prisma, log };
}

describe('EventConfigService invalidation', () => {
  let prisma: ReturnType<typeof createMockPrisma>;
  let service: EventConfigService;

  beforeEach(() => {
    prisma = createMockPrisma();
    service = new EventConfigService(prisma as never);
  });

  it('reloads after a write that lands while a load is in flight', async () => {
    let release: (rows: unknown[]) => void = () => undefined;
    prisma.eventTypeConfig.findMany
      .mockImplementationOnce(() => new Promise((resolve) => (release = resolve)))
      .mockResolvedValue([createEventType({ slug: 'speeding' }), createEventType({ slug: 'new' })]);

    const before = service.getAllEventTypes();
    // The write: stored, then invalidated, while the load above still reads.
    service.invalidateCache();
    const after = await service.getEventType('new');
    release([createEventType({ slug: 'speeding' })]);
    await before;

    expect(after?.slug).toBe('new');
    // The pre-write rows landed last, but are not trusted for the TTL.
    expect((await service.getAllEventTypes()).map((t) => t.slug)).toEqual(['speeding', 'new']);
    expect(prisma.eventTypeConfig.findMany).toHaveBeenCalledTimes(3);
  });
});

describe('announceEventConfigChange / listenForEventConfigChanges', () => {
  it("clears the writer's cache and every other instance's", async () => {
    const { redis } = fakeRedis();
    const writer = instance(redis);
    const other = instance(redis);
    for (const node of [writer, other]) {
      node.prisma.eventTypeConfig.findMany.mockResolvedValue([createEventType()]);
      await listenForEventConfigChanges(node.fastify, node.eventConfig);
      await node.eventConfig.getAllEventTypes();
    }

    await announceEventConfigChange(writer.fastify);
    await writer.eventConfig.getAllEventTypes();
    await other.eventConfig.getAllEventTypes();

    expect(redis.publish).toHaveBeenCalledWith(EVENT_CONFIG_CHANNEL, expect.any(String));
    expect(writer.prisma.eventTypeConfig.findMany).toHaveBeenCalledTimes(2);
    expect(other.prisma.eventTypeConfig.findMany).toHaveBeenCalledTimes(2);
  });

  it('ignores messages on other channels', async () => {
    const { redis, subscribers } = fakeRedis();
    const node = instance(redis);
    node.prisma.eventTypeConfig.findMany.mockResolvedValue([createEventType()]);
    await listenForEventConfigChanges(node.fastify, node.eventConfig);
    await node.eventConfig.getAllEventTypes();

    subscribers[0]?.emit('message', 'fleet:org-1', '{}');
    await node.eventConfig.getAllEventTypes();

    expect(node.prisma.eventTypeConfig.findMany).toHaveBeenCalledTimes(1);
  });

  it('still clears its own cache when the publish fails', async () => {
    const redis = { publish: vi.fn().mockRejectedValue(new Error('down')) };
    const node = instance(redis);
    node.prisma.eventTypeConfig.findMany.mockResolvedValue([createEventType()]);
    await node.eventConfig.getAllEventTypes();

    await expect(announceEventConfigChange(node.fastify)).resolves.toBeUndefined();
    await node.eventConfig.getAllEventTypes();

    expect(node.prisma.eventTypeConfig.findMany).toHaveBeenCalledTimes(2);
    expect(node.log.warn).toHaveBeenCalled();
  });

  it('listens on nothing when Redis cannot subscribe', async () => {
    const node = instance({});
    expect(await listenForEventConfigChanges(node.fastify, node.eventConfig)).toBeNull();
  });

  it('closes the subscriber connection when the SUBSCRIBE is refused', async () => {
    const quit = vi.fn(async () => 'OK');
    const sub = Object.assign(new EventEmitter(), {
      subscribe: vi.fn().mockRejectedValue(new Error('NOPERM')),
      quit,
    });
    const node = instance({ duplicate: () => sub });

    expect(await listenForEventConfigChanges(node.fastify, node.eventConfig)).toBeNull();
    expect(quit).toHaveBeenCalled();
  });
});
