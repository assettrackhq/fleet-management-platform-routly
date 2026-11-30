import { type AccumulatorKind, Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import type { NormalizedMessage } from '../../types/index.js';
import { type AccumulatorState, accumulate, value } from './accumulators.js';

const KINDS: AccumulatorKind[] = ['ODOMETER', 'ENGINE_HOURS'];

/** What an expression reads them as. Metres and seconds, like everything else. */
const SENSOR_NAMES: Record<AccumulatorKind, string> = {
  ODOMETER: 'odometer',
  ENGINE_HOURS: 'engineHours',
};

export type AccumulatorReadings = Map<string, Record<string, number>>;

const EMPTY: AccumulatorState = {
  raw: 0,
  offset: 0,
  deviceRaw: null,
  lastLat: null,
  lastLon: null,
  lastAt: null,
  lastOn: false,
};

/**
 * Running totals, folded over a batch and stored.
 *
 * Postgres rather than Redis, unlike every other piece of state in ingestion.
 * The calculators' state expires after 36 hours by design — a dead device
 * should forget its half-open trip. An odometer must not forget anything, ever:
 * it is what a service interval is measured against, and there is no telemetry
 * to rebuild it from once ClickHouse has aged the messages out after a week.
 *
 * One read and one write per batch, not per message. A webhook carries a few
 * dozen vehicles and a few hundred messages between them.
 */
export class AccumulatorService {
  constructor(private readonly fastify: FastifyInstance) {}

  /**
   * Folds each vehicle's messages into its totals and persists them.
   *
   * Returns the readings, so the caller can hand them to the sensor layer
   * without reading them back.
   */
  async apply(
    batch: Array<{ vehicleId: string; organizationId: string; messages: NormalizedMessage[] }>
  ): Promise<AccumulatorReadings> {
    const readings: AccumulatorReadings = new Map();
    if (batch.length === 0) return readings;

    const vehicleIds = batch.map((entry) => entry.vehicleId);
    const orgByVehicle = new Map(batch.map((entry) => [entry.vehicleId, entry.organizationId]));
    const rows = await this.fastify.prisma.vehicleAccumulator.findMany({
      where: { vehicleId: { in: vehicleIds } },
    });

    const stored = new Map<string, AccumulatorState>();
    for (const row of rows) {
      stored.set(`${row.vehicleId}:${row.kind}`, {
        raw: row.raw,
        offset: row.offset,
        deviceRaw: row.deviceRaw,
        lastLat: row.lastLat,
        lastLon: row.lastLon,
        lastAt: row.lastAt,
        lastOn: row.lastOn,
      });
    }

    const writes: Array<{ vehicleId: string; kind: AccumulatorKind; state: AccumulatorState }> = [];

    for (const entry of batch) {
      const perVehicle: Record<string, number> = {};

      for (const kind of KINDS) {
        const key = `${entry.vehicleId}:${kind}`;
        let state = stored.get(key) ?? EMPTY;
        let moved = false;

        for (const message of entry.messages) {
          // Idempotency: a provider retry after a timeout redelivers the whole
          // batch while storage dedups on (ident, timestamp). Without this the
          // same points are accumulated twice and `raw` is corrupted permanently.
          const lastTs = state.lastAt?.getTime() ?? null;
          if (lastTs !== null && message.timestamp.getTime() <= lastTs) continue;
          const next = accumulate(kind, state, message);
          if (next) {
            state = next;
            moved = true;
          } else if (state.lastAt === null || message.timestamp > state.lastAt) {
            // Track the high-water mark even when the message says nothing
            // about this kind, so a redelivered batch stays skipped.
            // `moved` stays false: no counter changed, no row to write.
            state = { ...state, lastAt: message.timestamp };
          }
        }

        perVehicle[SENSOR_NAMES[kind]] = value(state);
        // Nothing to say: a batch of position-only messages leaves the odometer
        // where it was, and writing the row anyway would touch every vehicle on
        // every webhook for no change.
        if (moved) writes.push({ vehicleId: entry.vehicleId, kind, state });
      }

      readings.set(entry.vehicleId, perVehicle);
    }

    if (writes.length > 0) await this.write(writes, orgByVehicle);

    return readings;
  }

  /**
   * Every changed total in one statement.
   *
   * `offset` is deliberately absent from the update: a calibration that lands
   * between this batch's read and its write must survive, and it is the one
   * field ingestion never owns.
   */
  private async write(
    writes: Array<{ vehicleId: string; kind: AccumulatorKind; state: AccumulatorState }>,
    orgByVehicle: Map<string, string>
  ): Promise<void> {
    const column = <T>(pick: (state: AccumulatorState, vehicleId: string) => T) =>
      writes.map(({ state, vehicleId }) => pick(state, vehicleId));
    await this.fastify.prisma.$executeRaw(Prisma.sql`
      INSERT INTO "vehicle_accumulator"
        ("organization_id", "vehicle_id", "kind", "raw", "offset", "device_raw",
         "last_lat", "last_lon", "last_at", "last_on", "updated_at")
      SELECT o, v, k, r, f, d, la, lo, at, c, now()
      FROM unnest(
        ${column((_, vehicleId) => orgByVehicle.get(vehicleId))}::uuid[],
        ${writes.map((w) => w.vehicleId)}::uuid[],
        ${writes.map((w) => w.kind)}::"AccumulatorKind"[],
        ${column((state) => state.raw)}::double precision[],
        ${column((state) => state.offset)}::double precision[],
        ${column((state) => state.deviceRaw)}::double precision[],
        ${column((state) => state.lastLat)}::double precision[],
        ${column((state) => state.lastLon)}::double precision[],
        ${column((state) => state.lastAt)}::timestamptz[],
        ${column((state) => state.lastOn)}::boolean[]
      ) AS t(o, v, k, r, f, d, la, lo, at, c)
      ON CONFLICT ("vehicle_id", "kind") DO UPDATE SET
        "raw" = EXCLUDED."raw",
        "device_raw" = EXCLUDED."device_raw",
        "last_lat" = EXCLUDED."last_lat",
        "last_lon" = EXCLUDED."last_lon",
        "last_at" = EXCLUDED."last_at",
        "last_on" = EXCLUDED."last_on",
        "updated_at" = EXCLUDED."updated_at"
    `);
  }

  /**
   * Sets a vehicle's reading to what an operator says it is.
   *
   * Moves the offset, never the accumulated value — see `calibrate`. Reads the
   * current row inside the same transaction as the write, because the figure
   * being corrected is the one on screen and a batch landing in between would
   * otherwise be silently discarded.
   */
  async setReading(vehicleId: string, kind: AccumulatorKind, declared: number): Promise<number> {
    return this.fastify.prisma.$transaction(async (tx) => {
      const row = await tx.vehicleAccumulator.findUnique({
        where: { vehicleId_kind: { vehicleId, kind } },
      });

      const { organizationId } = await tx.vehicle.findUniqueOrThrow({
        where: { id: vehicleId },
        select: { organizationId: true },
      });
      const raw = row?.raw ?? 0;
      const offset = declared - raw;

      await tx.vehicleAccumulator.upsert({
        where: { vehicleId_kind: { vehicleId, kind } },
        update: { offset },
        create: { organizationId, vehicleId, kind, raw: 0, offset },
      });

      return raw + offset;
    });
  }
}
