import type { PrismaClient } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import type { GeocodingLocks } from './locks.js';
import { countMissingAddresses, findNextTrip, updateTripAddresses } from './queries.js';
import type { GeocodingConfig, GeocodingMetrics, TripToGeocode } from './types.js';

/**
 * The slowest the idle poll is allowed to get.
 *
 * A trip that arrives while the worker is backed off waits at most this long,
 * and `trigger()` cuts even that short when the webhook path records one.
 */
const MAX_IDLE_POLL_MS = 60_000;

/**
 * Mutable tick state, owned by the service so `trigger()` and `stop()` can
 * still see and reset it without reaching into the queue runner.
 */
export interface QueueTickState {
  isProcessing: boolean;
  idleTicks: number;
  nextPollAt: number;
}

/** What one queue tick needs from the service, without the service itself. */
export interface QueueTickContext {
  prisma: PrismaClient;
  log: FastifyBaseLogger;
  locks: GeocodingLocks;
  config: GeocodingConfig;
  metrics: GeocodingMetrics;
  reverseGeocode: (lat: number, lon: number) => Promise<string | null>;
  isStopping: () => boolean;
}

/** How long to wait before asking again, once the queue has come up empty. */
function backoffMsFor(config: GeocodingConfig, idleTicks: number): number {
  if (idleTicks === 0) return 0;
  const grown = config.pollIntervalMs * 2 ** idleTicks;
  return Math.min(grown, MAX_IDLE_POLL_MS);
}

/**
 * One tick of the background queue: claim leadership, drain what is missing,
 * then back the poll off when there was nothing to do.
 *
 * Lives apart from the service so the file holding the lifecycle (start, stop,
 * trigger, metrics) does not also hold the queue walk itself.
 */
export async function runQueueTick(ctx: QueueTickContext, state: QueueTickState): Promise<void> {
  if (state.isProcessing || ctx.isStopping()) return;
  if (Date.now() < state.nextPollAt) return;
  state.isProcessing = true;
  let leaderLockAcquired = false;

  try {
    if (ctx.isStopping()) return; // Check again after setting isProcessing
    leaderLockAcquired = await ctx.locks.tryAcquireLeader(ctx.config.pollIntervalMs);
    if (!leaderLockAcquired) return;

    const queueSize = await countMissingAddresses(ctx.prisma);
    ctx.metrics.queueSize = queueSize;

    const processed = await drainQueue(ctx);
    if (processed > 0) ctx.metrics.lastRunAt = new Date();

    // The queue was counted before the run and nothing else writes to it here,
    // so what is left follows from what was done. Counting again is a second
    // pass over the table for a number already known.
    ctx.metrics.queueSize = Math.max(0, queueSize - processed);
    state.idleTicks = processed > 0 ? 0 : state.idleTicks + 1;
    state.nextPollAt = Date.now() + backoffMsFor(ctx.config, state.idleTicks);
  } catch (error) {
    ctx.metrics.errorCount++;
    ctx.log.error({ err: error }, 'GeocodingService error');
  } finally {
    if (leaderLockAcquired) await ctx.locks.releaseLeader();
    state.isProcessing = false;
  }
}

async function drainQueue(ctx: QueueTickContext): Promise<number> {
  const startedAt = Date.now();
  const { maxTripsPerRun, maxRunMs, recentWindowMinutes } = ctx.config;
  const excluded: string[] = [];
  let processed = 0;
  let skipped = 0;

  while (processed < maxTripsPerRun && Date.now() - startedAt < maxRunMs && !ctx.isStopping()) {
    const trip = await findNextTrip(ctx.prisma, excluded, recentWindowMinutes);
    if (!trip) break;

    const result = await geocodeOneTrip(ctx, trip);
    if (result === 'skipped') {
      excluded.push(trip.id);
      if (++skipped >= maxTripsPerRun) break;
      continue;
    }
    processed++;
  }
  return processed;
}

async function geocodeOneTrip(
  ctx: QueueTickContext,
  trip: TripToGeocode
): Promise<'processed' | 'skipped'> {
  const locked = await ctx.locks.tryAcquireTrip(trip.id);
  if (!locked) return 'skipped';

  try {
    const updates: { startAddress?: string; endAddress?: string } = {};

    if (!trip.startAddress && trip.startLat && trip.startLon) {
      const addr = await ctx.reverseGeocode(trip.startLat, trip.startLon);
      if (addr) updates.startAddress = addr;
    }
    if (!trip.endAddress && trip.endLat && trip.endLon) {
      const addr = await ctx.reverseGeocode(trip.endLat, trip.endLon);
      if (addr) updates.endAddress = addr;
    }

    if (Object.keys(updates).length > 0) {
      await updateTripAddresses(ctx.prisma, trip.id, updates);
      ctx.metrics.tripsGeocoded++;
      ctx.log.info({ tripId: trip.id, ...updates }, 'Trip geocoded');
    }
    return 'processed';
  } finally {
    await ctx.locks.releaseTrip(trip.id);
  }
}
