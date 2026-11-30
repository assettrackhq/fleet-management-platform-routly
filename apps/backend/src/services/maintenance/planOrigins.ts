import type { MaintenancePlan } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import type { Readings } from './readings.js';
import { readingsFor } from './readings.js';

/** The plan fields a write stored, in metres, seconds and days. */
type Stored = Partial<
  Pick<
    MaintenancePlan,
    | 'intervalMeters'
    | 'intervalSeconds'
    | 'intervalDays'
    | 'lastServiceAt'
    | 'lastServiceMeters'
    | 'lastServiceSeconds'
  >
>;

/**
 * Where a plan's intervals start, as the plan routes write them.
 *
 * Two columns per axis. `lastService*` is the origin the standing counts from;
 * `origin*` is the creation snapshot it falls back to when no record in
 * the journal speaks to that axis (`services/maintenance/origin.ts`). A
 * write made while the plan has no journal sets both, because then the
 * snapshot is the origin; once records exist only the snapshot is written here
 * and the journal decides the origin.
 */

type Origin = Pick<MaintenancePlan, 'lastServiceAt' | 'lastServiceMeters' | 'lastServiceSeconds'>;

/**
 * A new plan starts at the vehicle's current reading, not zero — a
 * 10,000 km plan for a truck at 90,000 km starts at 90,000. An explicit "last
 * service was…" overrides the snapshot per axis; an explicit null is no origin
 * at all, which is what omitting it means, so it takes the snapshot too rather
 * than leaving the axis waiting.
 */
export function creationOrigins(stored: Stored, current: Readings | undefined) {
  const origin: Origin = {
    lastServiceAt: stored.lastServiceAt ?? null,
    lastServiceMeters:
      stored.lastServiceMeters ?? (current?.hasOdometer ? current.odometerMeters : null),
    lastServiceSeconds:
      stored.lastServiceSeconds ?? (current?.hasEngineSeconds ? current.engineSeconds : null),
  };
  return {
    ...origin,
    originAt: origin.lastServiceAt,
    originMeters: origin.lastServiceMeters,
    originSeconds: origin.lastServiceSeconds,
  };
}

/**
 * Where the axes a PATCH switches on start counting from.
 *
 * An axis that was null had no interval, so whatever origin the plan carries
 * for it — `createdAt` for the calendar, an old completion's reading, or
 * nothing — was never an interval anybody meant. Counted from there, adding a
 * yearly inspection to a plan written two years ago makes it overdue on the
 * spot. The new axis starts now instead: today for the calendar, the current
 * reading for a counter (or none yet, for the first reading to fill in). A
 * value the same PATCH gives explicitly wins, and the notified marker is
 * cleared because the plan has a clock it has never been warned about.
 */
export async function originsForNewAxes(
  fastify: FastifyInstance,
  existing: MaintenancePlan,
  stored: Stored
): Promise<Partial<MaintenancePlan>> {
  const addsMeters = existing.intervalMeters === null && stored.intervalMeters != null;
  const addsSeconds = existing.intervalSeconds === null && stored.intervalSeconds != null;
  const addsDays = existing.intervalDays === null && stored.intervalDays != null;
  if (!addsMeters && !addsSeconds && !addsDays) return {};

  const origins: Partial<MaintenancePlan> = { lastNotifiedAt: null, lastNotifiedStatus: null };
  if (addsDays && stored.lastServiceAt == null) origins.lastServiceAt = new Date();
  const wantsMeters = addsMeters && stored.lastServiceMeters == null;
  const wantsSeconds = addsSeconds && stored.lastServiceSeconds == null;
  if (wantsMeters || wantsSeconds) {
    const current = (await readingsFor(fastify, [existing.vehicleId])).get(existing.vehicleId);
    if (wantsMeters)
      origins.lastServiceMeters = current?.hasOdometer ? current.odometerMeters : null;
    if (wantsSeconds) {
      origins.lastServiceSeconds = current?.hasEngineSeconds ? current.engineSeconds : null;
    }
  }
  return origins;
}

/**
 * A PATCH's origin writes, placed where the journal lets them land.
 *
 * Without records the value is both origin and snapshot. With records the
 * hand-typed origin was already refused (409), so what is left here is the
 * snapshot `originsForNewAxes` took for a newly switched-on axis: it becomes
 * the snapshot only, and the recompute that follows the write takes the
 * journal's value where a record has one — a real service outranks "now".
 */
export function placeOrigins(
  data: Partial<MaintenancePlan>,
  hasJournal: boolean
): Partial<MaintenancePlan> {
  const { lastServiceAt, lastServiceMeters, lastServiceSeconds, ...rest } = data;
  const snapshot: Partial<MaintenancePlan> = {
    ...(lastServiceAt !== undefined ? { originAt: lastServiceAt } : {}),
    ...(lastServiceMeters !== undefined ? { originMeters: lastServiceMeters } : {}),
    ...(lastServiceSeconds !== undefined ? { originSeconds: lastServiceSeconds } : {}),
  };
  return hasJournal ? { ...rest, ...snapshot } : { ...data, ...snapshot };
}
