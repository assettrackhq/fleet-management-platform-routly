import type { FastifyInstance } from 'fastify';
import { channelFor, type FleetUpdate, localBus } from './channel.js';

/** At most one announcement per vehicle per window; a batch already dedupes. */
export const COALESCE_MS = 2500;
/** Past this many remembered vehicles, forget the ones whose window closed. */
const PRUNE_ABOVE = 4096;

interface PendingVehicle {
  organizationId: string;
  vehicleId: string;
}

/** When each vehicle was last announced, keyed `org:vehicle`. */
const lastSent = new Map<string, number>();
/**
 * Vehicles that moved inside their window. Each is announced when the window
 * closes — the trailing edge — so the last thing a vehicle did (stopping, say)
 * always reaches the map instead of being swallowed by the coalescing.
 */
const pending = new Map<string, PendingVehicle>();
let flushTimer: ReturnType<typeof setTimeout> | null = null;
/** When the armed timer fires. */
let flushAt = 0;
let flushTarget: FastifyInstance | null = null;

const keyOf = (organizationId: string, vehicleId: string) => `${organizationId}:${vehicleId}`;

type PublishRedis = { publish?: (channel: string, message: string) => Promise<unknown> };

async function publishToOrg(
  fastify: FastifyInstance,
  organizationId: string,
  payload: string
): Promise<void> {
  const redis = fastify.redis as unknown as PublishRedis | undefined;
  try {
    if (redis && typeof redis.publish === 'function') {
      await redis.publish(channelFor(organizationId), payload);
      return;
    }
    throw new Error('redis publish unavailable');
  } catch {
    localBus.emit('update', payload);
  }
}

async function publishGrouped(fastify: FastifyInstance, due: PendingVehicle[]): Promise<void> {
  const byOrg = new Map<string, string[]>();
  for (const { organizationId, vehicleId } of due) {
    const ids = byOrg.get(organizationId) ?? [];
    ids.push(vehicleId);
    byOrg.set(organizationId, ids);
  }
  for (const [organizationId, vehicleIds] of byOrg) {
    const payload = JSON.stringify({ organizationId, vehicleIds } satisfies FleetUpdate);
    await publishToOrg(fastify, organizationId, payload);
  }
}

/**
 * Arm the trailing-send timer for the earliest pending deadline. A timer that
 * is already armed for a later deadline is replaced, or a vehicle whose window
 * closes first would wait for someone else's.
 */
function scheduleFlush(): void {
  if (pending.size === 0) return;
  let earliest = Number.POSITIVE_INFINITY;
  for (const key of pending.keys()) {
    earliest = Math.min(earliest, (lastSent.get(key) ?? 0) + COALESCE_MS);
  }
  if (flushTimer && flushAt <= earliest) return;
  if (flushTimer) clearTimeout(flushTimer);
  flushAt = earliest;
  flushTimer = setTimeout(
    () => {
      flushTimer = null;
      void flushDue();
    },
    Math.max(0, earliest - Date.now())
  );
  flushTimer.unref?.();
}

async function flushDue(): Promise<void> {
  const fastify = flushTarget;
  if (!fastify) return;
  const now = Date.now();
  const due: PendingVehicle[] = [];
  for (const [key, vehicle] of pending) {
    if (now - (lastSent.get(key) ?? 0) < COALESCE_MS) continue;
    pending.delete(key);
    lastSent.set(key, now);
    due.push(vehicle);
  }
  scheduleFlush();
  await publishGrouped(fastify, due).catch((error: unknown) =>
    fastify.log.warn({ err: error }, 'Fleet stream trailing publish failed')
  );
}

function pruneLastSent(now: number): void {
  if (lastSent.size <= PRUNE_ABOVE) return;
  for (const [key, at] of lastSent) {
    if (now - at >= COALESCE_MS && !pending.has(key)) lastSent.delete(key);
  }
}

/**
 * Announce stored telemetry per organisation, coalesced per vehicle: the first
 * move in a window goes out at once, later ones in the same window go out
 * together when it closes. Works the same with and without the webhook buffer
 * and across instances: every instance runs the same pipeline (see
 * `processing.pipeline.ts`), publishes to the same per-organisation channel,
 * and forwards what it hears to its own sockets.
 */
export async function publishFleetUpdates(
  fastify: FastifyInstance,
  updates: FleetUpdate[]
): Promise<void> {
  flushTarget = fastify;
  const now = Date.now();
  const due: PendingVehicle[] = [];
  for (const { organizationId, vehicleIds } of updates) {
    for (const vehicleId of new Set(vehicleIds)) {
      const key = keyOf(organizationId, vehicleId);
      if (pending.has(key)) continue;
      const last = lastSent.get(key);
      if (last === undefined || now - last >= COALESCE_MS) {
        lastSent.set(key, now);
        due.push({ organizationId, vehicleId });
      } else {
        pending.set(key, { organizationId, vehicleId });
      }
    }
  }
  pruneLastSent(now);
  scheduleFlush();
  await publishGrouped(fastify, due);
}

/** Forget every window and drop the trailing sends; tests only. */
export function resetPublisher(): void {
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = null;
  flushTarget = null;
  lastSent.clear();
  pending.clear();
}
