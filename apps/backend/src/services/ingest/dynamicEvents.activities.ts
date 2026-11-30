import { Prisma, type Severity } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { vehicleFacts } from './batchContext.js';

/**
 * Open/close tracking for STATEFUL configured event types, beside the batch.
 *
 * A stateful condition opens an Activity row when it becomes true and closes
 * it when it becomes false, so "what is on right now" is one query over open
 * rows — the same rows the calculators write, which is why the live endpoint
 * reads both through one lookup. Point events still fire on transitions for
 * the feed; repeats while open are swallowed here rather than spilling one
 * event per message into it.
 */

export interface ActivityTransition {
  /** `end` is set when the stint also closed inside this batch. */
  opens: Array<{
    vehicleId: string;
    type: string;
    begin: Date;
    end: Date | null;
    severity?: Severity;
    /** Tier, weight and value, for a type that scores as an eco-driving violation. */
    metrics?: Prisma.InputJsonObject;
  }>;
  closes: Array<{ id: string; end: Date }>;
}

/** The id a stint opened in this batch carries until its row exists. */
const PENDING = 'pending:';

/** Vehicle ids per round trip, the bound every fleet-wide id lookup uses. */
const ID_BATCH = 500;

export function emptyTransitions(): ActivityTransition {
  return { opens: [], closes: [] };
}

/**
 * One message's open/close decision for a stateful condition. Answers
 * whether the evaluator's point event for this message reaches the feed.
 *
 * `fired` is that point event; `level` says the evaluator reports the
 * condition on every message it holds (threshold, range, ...) rather than
 * edge-firing once (duration, geofence). Repeats while open are swallowed
 * for level evaluators - one event per message into the feed was the spam
 * this tracking exists to stop - while edge evaluators pass through,
 * exits included.
 */
export function applyStatefulTransition(args: {
  openActivities: Map<string, string>;
  transitions: ActivityTransition;
  vehicleId: string;
  slug: string;
  conditionTrue: boolean;
  fired: boolean;
  level: boolean;
  at: Date;
  /** When the stint began, if earlier than `at` (a DURATION that has just held long enough). */
  begin?: Date;
  /**
   * The type's severity, stored on the interval it opens: the journal lists
   * the interval in place of the event, so the row has to carry it.
   */
  severity?: Severity;
  /** Stored on the interval it opens; see `violationMetrics`. */
  metrics?: Prisma.InputJsonObject;
}): boolean {
  const { openActivities, transitions, vehicleId, slug, conditionTrue, fired, level, at } = args;
  const key = `${vehicleId}|${slug}`;
  const openId = openActivities.get(key) ?? null;
  if (conditionTrue && !openId) {
    openActivities.set(key, `${PENDING}${transitions.opens.length}`);
    transitions.opens.push({
      vehicleId,
      type: slug,
      begin: args.begin ?? at,
      end: null,
      severity: args.severity,
      metrics: args.metrics,
    });
    return fired;
  }
  if (!conditionTrue && openId) {
    openActivities.delete(key);
    if (openId.startsWith(PENDING)) {
      // The stint began in this batch, so there is no row to update yet: the
      // end goes onto the pending open and the row is written already closed.
      // Dropping it instead left the interval open for ever, and the vehicle
      // wore the state on the live map until somebody deleted the row.
      const pending = transitions.opens[Number(openId.slice(PENDING.length))];
      if (pending) pending.end = at;
    } else {
      transitions.closes.push({ id: openId, end: at });
    }
  }
  return fired && !level;
}

/** Open Activities for the batch's stateful configs, keyed `${vehicleId}|${slug}`. */
export async function prefetchOpenActivities(
  fastify: FastifyInstance,
  vehicleIds: string[],
  slugs: string[],
  /** Filled with each open row's begin, same keys, for a caller that needs it. */
  begins?: Map<string, Date>
): Promise<Map<string, string>> {
  const open = new Map<string, string>();
  if (vehicleIds.length === 0 || slugs.length === 0) return open;
  try {
    // Batched for the same reason every other fleet-wide id lookup is: a
    // provider replaying a day of telemetry sends one batch wide enough to
    // pass Postgres's 65535 bind parameters, and that throws rather than
    // crawls.
    for (let offset = 0; offset < vehicleIds.length; offset += ID_BATCH) {
      const rows = await fastify.prisma.activity.findMany({
        where: {
          vehicleId: { in: vehicleIds.slice(offset, offset + ID_BATCH) },
          type: { in: slugs },
          end: null,
        },
        select: { id: true, vehicleId: true, type: true, begin: true },
      });
      for (const row of rows) {
        open.set(`${row.vehicleId}|${row.type}`, row.id);
        begins?.set(`${row.vehicleId}|${row.type}`, row.begin);
      }
    }
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to prefetch open state Activities');
  }
  return open;
}

/**
 * Write the batch's transitions. Warn-only like every other persistence on
 * this path: a cache that could not be written is rebuilt, and ingest must
 * never fail because bookkeeping did.
 */
export async function persistActivityTransitions(
  fastify: FastifyInstance,
  transitions: ActivityTransition
): Promise<void> {
  const { opens, closes } = transitions;
  if (opens.length === 0 && closes.length === 0) return;
  try {
    if (opens.length > 0) {
      // A redelivered batch opens the same interval twice; the unique key on
      // (vehicle, type, partition, begin) drops the duplicate.
      const vehicles = await vehicleFacts(
        fastify.prisma,
        opens.map((o) => o.vehicleId)
      );
      const orgByVehicle = new Map([...vehicles].map(([id, v]) => [id, v.organizationId]));
      await fastify.prisma.activity.createMany({
        data: opens.map((open) => ({
          organizationId: orgByVehicle.get(open.vehicleId)!,
          vehicleId: open.vehicleId,
          type: open.type,
          begin: open.begin,
          end: open.end,
          severity: open.severity,
          ...(open.metrics ? { metrics: open.metrics } : {}),
        })),
        skipDuplicates: true,
      });
    }
    if (closes.length > 0) {
      // Each stint carries its own end; one statement closes them all.
      await fastify.prisma.$executeRaw(Prisma.sql`
        UPDATE "activity" AS a SET "ended_at" = t.e, "updated_at" = now()
        FROM unnest(
          ${closes.map((close) => close.id)}::uuid[],
          ${closes.map((close) => close.end)}::timestamptz[]
        ) AS t(i, e)
        WHERE a."id" = t.i AND a."ended_at" IS NULL
      `);
    }
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to persist state Activity transitions');
  }
}
