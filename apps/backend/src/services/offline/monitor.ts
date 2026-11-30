import { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { AlertPipeline } from '../alerts/AlertPipeline.js';
import type { MatchableEvent } from '../alerts/matching.js';
import {
  currentDeviceOf,
  deviceIdentitySelect,
  withDeviceIdentity,
  withDeviceWhere,
} from '../devices/identity.js';
import { OFFLINE_SLUG, type OfflineOpen, planOfflineTransitions } from './plan.js';
import { loadOfflineThresholdsMs } from './thresholds.js';

/**
 * What a rule on the `offline` event type matches: the slug's `_START` code,
 * the same opening-of-an-interval form every stateful type alerts on.
 */
const OFFLINE_START = 'OFFLINE_START';

export interface OfflineResult {
  opened: number;
  closed: number;
  alerts: number;
}

/**
 * Offline as a row, so something can fire on a vehicle going quiet.
 *
 * The read path derives offline from the last position on every request and
 * keeps doing so; this writes the same verdict down. Fleet-wide, per tick: the
 * active vehicles and the open offline rows from Postgres, the last position of
 * every tracker in one bulk telemetry read (the latest-position view on
 * ClickHouse), the thresholds in one settings read — then the decision in
 * memory and at most one insert and one update per distinct close time.
 *
 * Safe to run twice at once: an open is keyed on (vehicle, type, begin) with
 * `begin` the last message, so a second instance computes the same row and the
 * unique key drops it; only the rows this run actually inserted raise alerts,
 * and of those only the ones whose silence crossed the threshold recently
 * (see `ALERT_WINDOW_MS` in plan.ts).
 * A close is `end IS NULL`-guarded and lands once.
 */
export class OfflineMonitor {
  constructor(private readonly fastify: FastifyInstance) {}

  async run(now = new Date()): Promise<OfflineResult> {
    const { prisma } = this.fastify;
    const [vehicles, open] = await Promise.all([
      prisma.vehicle
        .findMany({
          where: { archivedAt: null, ...withDeviceWhere({ ident: { not: null } }) },
          select: {
            ...currentDeviceOf(deviceIdentitySelect.select),
            id: true,
            organizationId: true,
          },
        })
        .then((rows) => rows.map(withDeviceIdentity)),
      prisma.activity.findMany({
        where: { type: OFFLINE_SLUG, end: null },
        select: { id: true, vehicleId: true, begin: true },
      }),
    ]);
    if (vehicles.length === 0) return { opened: 0, closed: 0, alerts: 0 };

    // note: one IN list over every tracker, like the connectivity monitor and
    // the live endpoint; a fleet past Postgres's bind limit needs id batches.
    const [positions, thresholdsMs] = await Promise.all([
      this.fastify.telemetry.getLatestPositionsByIdentBulk(
        vehicles.map((vehicle) => vehicle.ident).filter((ident): ident is string => Boolean(ident))
      ),
      loadOfflineThresholdsMs(prisma, [...new Set(vehicles.map((v) => v.organizationId))]),
    ]);

    const plan = planOfflineTransitions({ vehicles, open, positions, thresholdsMs, now });

    const closed = await closeAll(this.fastify, plan.closes);

    if (plan.opens.length === 0) return { opened: 0, closed, alerts: 0 };

    const created = await prisma.activity.createManyAndReturn({
      data: plan.opens.map((row) => ({
        organizationId: vehicles.find((v) => v.id === row.vehicleId)!.organizationId,
        vehicleId: row.vehicleId,
        type: OFFLINE_SLUG,
        begin: row.begin,
        metrics: { thresholdMinutes: row.thresholdMs / 60_000 },
      })),
      skipDuplicates: true,
      select: { vehicleId: true, begin: true },
    });

    const alerts = await this.raiseAlerts(plan.opens, created);
    return { opened: created.length, closed, alerts };
  }

  private async raiseAlerts(
    opens: OfflineOpen[],
    created: Array<{ vehicleId: string; begin: Date }>
  ): Promise<number> {
    if (created.length === 0) return 0;
    const inserted = new Set(created.map((row) => `${row.vehicleId}|${row.begin.getTime()}`));
    const events: MatchableEvent[] = opens
      .filter((row) => row.alert && inserted.has(`${row.vehicleId}|${row.begin.getTime()}`))
      .map((row) => ({
        // Deterministic, like the interval engine's transitions, so the
        // pipeline's dedupe recognises a repeat.
        id: `${OFFLINE_SLUG}:start:${row.vehicleId}:${row.begin.toISOString()}`,
        vehicleId: row.vehicleId,
        type: OFFLINE_START,
        timestamp: row.begin,
        lat: row.lat,
        lon: row.lon,
        data: { lastSeen: row.begin.toISOString(), thresholdMinutes: row.thresholdMs / 60_000 },
      }));
    try {
      const result = await new AlertPipeline(this.fastify).process(events);
      return result.raised;
    } catch (error) {
      // The rows are written; a rule that could not be told is logged, not
      // retried by reopening the interval.
      this.fastify.log.warn({ err: error }, 'Offline transitions not delivered to alert rules');
      return 0;
    }
  }
}

/** Every close in one statement, each row with its own end. */
async function closeAll(
  fastify: FastifyInstance,
  closes: Array<{ id: string; end: Date }>
): Promise<number> {
  if (closes.length === 0) return 0;
  const values = Prisma.join(
    closes.map((close) => Prisma.sql`(${close.id}::uuid, ${close.end}::timestamptz)`)
  );
  return fastify.prisma.$executeRaw`
    UPDATE "activity" AS a SET "ended_at" = v.end_at, "updated_at" = NOW()
    FROM (VALUES ${values}) AS v(id, end_at)
    WHERE a.id = v.id AND a."ended_at" IS NULL
  `;
}
