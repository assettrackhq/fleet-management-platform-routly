import type { FastifyInstance } from 'fastify';
import { vi } from 'vitest';
import type { FleetUpdate } from '../bus.js';

export function fastifyWithRedis(redis: unknown): FastifyInstance {
  return {
    redis,
    log: { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() },
  } as unknown as FastifyInstance;
}

/** A Redis whose publishes are recorded, as `{ channel, update }`. */
export function recordingRedis() {
  const published: Array<{ channel: string; update: FleetUpdate }> = [];
  const redis = {
    publish: vi.fn(async (channel: string, message: string) => {
      published.push({ channel, update: JSON.parse(message) as FleetUpdate });
      return 1;
    }),
  };
  return { redis, published };
}

/**
 * A Redis whose `duplicate()` hands out a subscriber that delivers what is
 * published to the channels it subscribed — the pub/sub contract the hub
 * relies on, with nothing filtered on the publishing side.
 */
export function pubSubRedis() {
  const listeners: Array<(channel: string, message: string) => void> = [];
  const channels = new Set<string>();
  const subscriber = {
    on: vi.fn((event: string, listener: (channel: string, message: string) => void) => {
      if (event === 'message') listeners.push(listener);
    }),
    subscribe: vi.fn(async (channel: string) => channels.add(channel)),
    unsubscribe: vi.fn(async (channel: string) => channels.delete(channel)),
    quit: vi.fn(async () => 'OK'),
  };
  const redis = {
    duplicate: vi.fn(() => subscriber),
    publish: vi.fn(async (channel: string, message: string) => {
      if (!channels.has(channel)) return 0;
      for (const listener of listeners) listener(channel, message);
      return 1;
    }),
  };
  return { redis, subscriber, channels };
}
