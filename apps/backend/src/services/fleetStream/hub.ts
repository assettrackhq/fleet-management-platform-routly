import type { FastifyInstance } from 'fastify';
import { channelFor, type FleetUpdate, localBus, parseFleetUpdate } from './channel.js';

type FleetUpdateHandler = (update: FleetUpdate) => void;

interface Subscriber {
  on(event: string, listener: (...args: unknown[]) => void): unknown;
  subscribe(channel: string): Promise<unknown>;
  unsubscribe(channel: string): Promise<unknown>;
  quit(): Promise<unknown>;
}

type SubscribeRedis = { duplicate?: () => Subscriber };

/**
 * The process's one listening end.
 *
 * One Redis subscriber connection per process, not per socket: a subscriber
 * connection per open tab ran out of Redis connections long before it ran out
 * of anything else. Organisations are subscribed on their first socket and
 * unsubscribed on their last, so the connection only carries what some socket
 * here can hear — not every tenant's traffic, filtered in-process.
 */
interface Hub {
  subscriber: Subscriber | null;
  handlers: Map<string, Set<FleetUpdateHandler>>;
  /** The SUBSCRIBE in flight per organisation, so a second socket waits on it. */
  ready: Map<string, Promise<void>>;
  onLocal: (payload: unknown) => void;
}

let hub: Hub | null = null;

function dispatch(fastify: FastifyInstance, payload: unknown, channel?: string): void {
  const update = parseFleetUpdate(payload);
  if (!update) {
    fastify.log.warn('Ignoring malformed fleet stream message');
    return;
  }
  // A message is only trusted for the organisation its channel names.
  if (channel !== undefined && channel !== channelFor(update.organizationId)) return;
  const handlers = hub?.handlers.get(update.organizationId);
  if (!handlers) return;
  for (const handler of handlers) handler(update);
}

function openSubscriber(fastify: FastifyInstance): Subscriber | null {
  const redis = fastify.redis as unknown as SubscribeRedis | undefined;
  if (!redis || typeof redis.duplicate !== 'function') return null;
  try {
    // A dedicated connection: a subscriber connection cannot publish, and
    // sharing the instance connection would turn all of it subscriber-only.
    const subscriber = redis.duplicate();
    subscriber.on('message', (channel: unknown, message: unknown) => {
      if (typeof channel === 'string') dispatch(fastify, message, channel);
    });
    // An unheard 'error' on an emitter takes the process down.
    subscriber.on('error', (error: unknown) => {
      fastify.log.warn({ err: error }, 'Fleet stream subscriber error');
    });
    return subscriber;
  } catch (error) {
    fastify.log.warn({ err: error }, 'Fleet stream Redis subscriber unavailable; local only');
    return null;
  }
}

function ensureHub(fastify: FastifyInstance): Hub {
  if (hub) return hub;
  const onLocal = (payload: unknown) => dispatch(fastify, payload);
  localBus.on('update', onLocal);
  hub = { subscriber: openSubscriber(fastify), handlers: new Map(), ready: new Map(), onLocal };
  return hub;
}

/**
 * Hear one organisation's announcements, from every instance. Returns the
 * unsubscribe: the route calls it when its socket closes, and the last socket
 * of an organisation releases the channel.
 *
 * Rejects when Redis refuses the SUBSCRIBE, for every socket waiting on it,
 * and forgets the organisation: a channel Redis never subscribed is not one
 * ioredis resubscribes on reconnect, so keeping the handlers would leave
 * every later socket of that organisation silently deaf. The route closes
 * the rejected sockets; their reconnect is the retry.
 */
export async function subscribeFleetUpdates(
  fastify: FastifyInstance,
  organizationId: string,
  handler: FleetUpdateHandler
): Promise<() => Promise<void>> {
  const current = ensureHub(fastify);
  let handlers = current.handlers.get(organizationId);
  if (!handlers) {
    const fresh = new Set<FleetUpdateHandler>();
    handlers = fresh;
    current.handlers.set(organizationId, fresh);
    const subscriber = current.subscriber;
    if (subscriber) {
      current.ready.set(
        organizationId,
        subscriber.subscribe(channelFor(organizationId)).then(
          () => undefined,
          (error: unknown) => {
            fastify.log.warn({ err: error }, 'Fleet stream Redis subscribe failed');
            if (current.handlers.get(organizationId) === fresh) {
              current.handlers.delete(organizationId);
              current.ready.delete(organizationId);
            }
            throw error;
          }
        )
      );
    }
  }
  handlers.add(handler);
  await current.ready.get(organizationId);

  return async () => {
    const set = current.handlers.get(organizationId);
    if (!set?.delete(handler) || set.size > 0) return;
    current.handlers.delete(organizationId);
    current.ready.delete(organizationId);
    if (current.subscriber && hub === current) {
      await current.subscriber.unsubscribe(channelFor(organizationId)).catch(() => undefined);
    }
  };
}

/** Drop every handler and close the subscriber connection. */
export async function closeHub(): Promise<void> {
  const closing = hub;
  hub = null;
  if (!closing) return;
  localBus.off('update', closing.onLocal);
  closing.handlers.clear();
  if (closing.subscriber) await closing.subscriber.quit().catch(() => undefined);
}
