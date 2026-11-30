import { Prisma, type PrismaClient } from '@prisma/client';
import { inIdBatches } from './activeStates/load.js';

export interface LatestEvent {
  id: string;
  type: string;
  timestamp: string;
  data: Prisma.JsonValue;
}

/**
 * The most recent event for each of the given vehicles, in one query.
 *
 * `DISTINCT ON` rather than a `findMany` per vehicle, or a `take` over the whole
 * fleet: the per-vehicle version is one round trip per row of the table, and a
 * fleet-wide `take` silently drops the vehicles whose last event is oldest —
 * exactly the ones a live view most needs to explain.
 *
 * Reads straight off `Event(vehicleId, timestamp)`, which already exists.
 */
export async function getLatestEventByVehicle(
  prisma: Pick<PrismaClient, '$queryRaw'>,
  vehicleIds: string[]
): Promise<Map<string, LatestEvent>> {
  const rows: Array<{
    vehicleId: string;
    id: string;
    type: string;
    timestamp: Date;
    data: Prisma.JsonValue;
  }> = [];
  // Bounded batches: every id is a bind parameter, and Postgres stops at 65535.
  await inIdBatches(vehicleIds, async (batch) => {
    rows.push(
      ...(await prisma.$queryRaw<typeof rows>`
        SELECT DISTINCT ON ("vehicle_id") "vehicle_id" AS "vehicleId", "id", "type", "timestamp", "data"
        FROM "event"
        WHERE "vehicle_id" IN (${Prisma.join(batch.map((id) => Prisma.sql`${id}::uuid`))})
        ORDER BY "vehicle_id", "timestamp" DESC
      `)
    );
  });

  return new Map(
    rows.map((row) => [
      row.vehicleId,
      {
        id: row.id,
        type: row.type,
        timestamp: row.timestamp.toISOString(),
        data: row.data,
      },
    ])
  );
}
