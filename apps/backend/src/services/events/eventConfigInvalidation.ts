import type { FastifyInstance } from 'fastify';

/**
 * Event-type writes reach every instance's EventConfigService cache.
 *
 * Every instance evaluates dynamic events on ingest from its own in-process
 * cache, and the admin write that changes a type lands on just one of them.
 * The writer clears its own cache at once, so the next evaluation there sees
 * the change, and announces it on this channel so the other instances clear
 * theirs. Pub/sub channels ignore ioredis' `keyPrefix`, hence the explicit one.
 */
export const EVENT_CONFIG_CHANNEL = 'routly:event-config:invalidate';

interface Invalidatable {
  invalidateCache(): void;
}

interface Subscriber {
  on(event: string, listener: (...args: unknown[]) => void): unknown;
  subscribe(channel: string): Promise<unknown>;
  quit(): Promise<unknown>;
}

/** The in-memory test mock has neither, so both are probed before use. */
type PubSubRedis = {
  publish?: (channel: string, message: string) => Promise<unknown>;
  duplicate?: () => Subscriber;
};

/**
 * Call after every successful event-type write. A failed publish is logged,
 * not thrown: the write is stored, this instance is current, and the others
 * catch up on their TTL as they did before.
 */
export async function announceEventConfigChange(fastify: FastifyInstance): Promise<void> {
  fastify.eventConfig.invalidateCache();
  const redis = fastify.redis as unknown as PubSubRedis | undefined;
  if (typeof redis?.publish !== 'function') return;
  try {
    await redis.publish(EVENT_CONFIG_CHANNEL, String(Date.now()));
  } catch (error) {
    fastify.log.warn({ err: error }, 'Event config invalidation publish failed');
  }
}

/**
 * Clear `service`'s cache whenever any instance announces a write. Returns the
 * close, or null when Redis cannot subscribe (the mock): then only the
 * writer's own cache is cleared, which is all a single instance needs.
 */
export async function listenForEventConfigChanges(
  fastify: FastifyInstance,
  service: Invalidatable
): Promise<(() => Promise<void>) | null> {
  const redis = fastify.redis as unknown as PubSubRedis | undefined;
  if (typeof redis?.duplicate !== 'function') return null;
  let subscriber: Subscriber | null = null;
  try {
    // A subscribed connection can do nothing else, so it gets its own.
    subscriber = redis.duplicate();
    subscriber.on('message', (channel: unknown) => {
      if (channel === EVENT_CONFIG_CHANNEL) service.invalidateCache();
    });
    // An unheard 'error' on an emitter takes the process down.
    subscriber.on('error', (error: unknown) => {
      fastify.log.warn({ err: error }, 'Event config subscriber error');
    });
    await subscriber.subscribe(EVENT_CONFIG_CHANNEL);
    const open = subscriber;
    return async () => {
      await open.quit().catch(() => undefined);
    };
  } catch (error) {
    await subscriber?.quit().catch(() => undefined);
    fastify.log.warn(
      { err: error },
      'Event config subscriber unavailable; local invalidation only'
    );
    return null;
  }
}
