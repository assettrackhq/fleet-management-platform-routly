import { type MaintenancePlan, type MaintenanceStatus, Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import type { Readings } from './readings.js';

/**
 * Where a plan's current interval starts, and which interval that is.
 *
 * A plan written before its vehicle ever reported an odometer has no origin on
 * that axis — null, which `standingOf` reads as "not yet", never as zero. The
 * first pass that finds a reading takes the snapshot creation would have taken,
 * so the interval starts from the first number the vehicle gave rather than
 * from the 90,000 km it already had on it.
 */

type Origins = Pick<
  MaintenancePlan,
  | 'id'
  | 'intervalMeters'
  | 'intervalSeconds'
  | 'lastServiceAt'
  | 'lastServiceMeters'
  | 'lastServiceSeconds'
  | 'createdAt'
  | 'vehicleId'
>;

/**
 * Writes the missing origins and answers the plans as they now stand.
 *
 * Each axis is written with its own `null` guard, so a completion that lands
 * between the read and this write keeps the reading off the invoice, and the
 * snapshot is taken exactly once however many replicas run the pass. A guard
 * that lost leaves the plan as it was read — no origin, no vote — for this
 * run; the next one reads what the completion wrote.
 */
export async function snapshotMissingOrigins<T extends Origins>(
  fastify: FastifyInstance,
  plans: T[],
  readings: Map<string, Readings>
): Promise<T[]> {
  const writes: Array<{ index: number; axis: 'meters' | 'seconds'; value: number }> = [];
  plans.forEach((plan, index) => {
    const reading = readings.get(plan.vehicleId);
    if (!reading) return;
    if (plan.intervalMeters && plan.lastServiceMeters === null && reading.hasOdometer) {
      writes.push({ index, axis: 'meters', value: reading.odometerMeters });
    }
    if (plan.intervalSeconds && plan.lastServiceSeconds === null && reading.hasEngineSeconds) {
      writes.push({ index, axis: 'seconds', value: reading.engineSeconds });
    }
  });
  if (writes.length === 0) return plans;

  // One guarded statement per axis; RETURNING says which guards held.
  const claimed = async (axis: 'meters' | 'seconds'): Promise<Set<string>> => {
    const mine = writes.filter((write) => write.axis === axis);
    if (mine.length === 0) return new Set();
    const ids = mine.map(({ index }) => plans[index].id);
    const values = mine.map(({ value }) => value);
    // The creation snapshot is filled with it: this is the snapshot creation
    // would have taken, and the one a plan whose journal is later emptied must
    // fall back to (see origin.ts).
    const rows = await fastify.prisma.$queryRaw<Array<{ id: string }>>(
      axis === 'meters'
        ? Prisma.sql`
            UPDATE "maintenance_plan" AS p
            SET "last_service_meters" = t.v, "origin_meters" = t.v, "updated_at" = now()
            FROM unnest(${ids}::uuid[], ${values}::float8[]) AS t(i, v)
            WHERE p."id" = t.i AND p."last_service_meters" IS NULL
            RETURNING p."id"`
        : Prisma.sql`
            UPDATE "maintenance_plan" AS p
            SET "last_service_seconds" = t.v, "origin_seconds" = t.v, "updated_at" = now()
            FROM unnest(${ids}::uuid[], ${values}::float8[]) AS t(i, v)
            WHERE p."id" = t.i AND p."last_service_seconds" IS NULL
            RETURNING p."id"`
    );
    return new Set(rows.map((row) => row.id));
  };
  const [meters, seconds] = await Promise.all([claimed('meters'), claimed('seconds')]);

  const next = [...plans];
  for (const { index, axis, value } of writes) {
    if (!(axis === 'meters' ? meters : seconds).has(plans[index].id)) continue;
    next[index] =
      axis === 'meters'
        ? { ...next[index], lastServiceMeters: value }
        : { ...next[index], lastServiceSeconds: value };
  }
  return next;
}

/**
 * The interval a plan is in, as a string that changes whenever it restarts.
 *
 * Completion moves `lastServiceAt`, and so does a PATCH that adds a calendar
 * axis. Either is a new interval whose crossings are new incidents, so this
 * goes into the alert's `eventId` — which a zero dedupe window uses as its
 * bucket — and the notification's, which is how a retried run knows who was
 * already told. The distance and engine origins stay out on purpose: the
 * first-reading snapshot above fills them in mid-interval, and a key that
 * moved with it would tell everybody a second time about the same crossing.
 */
function reminderCycle(plan: Pick<Origins, 'lastServiceAt' | 'createdAt'>): string {
  return (plan.lastServiceAt ?? plan.createdAt).toISOString();
}

export function reminderKey(
  plan: Pick<Origins, 'id' | 'lastServiceAt' | 'createdAt'>,
  status: MaintenanceStatus
): string {
  return `${plan.id}:${reminderCycle(plan)}:${status}`;
}
