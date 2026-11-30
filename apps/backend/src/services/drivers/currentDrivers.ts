import type { PrismaClient } from '@prisma/client';

export interface CurrentDriver {
  id: string;
  name: string;
  /** When the current stint began. */
  since: string;
  source: 'DEVICE_KEY' | 'MANUAL';
}

/**
 * Ids per round trip, the same bound the list's telemetry lookups use.
 *
 * Prisma puts every id of an `IN (...)` into the query as its own bind
 * parameter and Postgres stops at 65535 of them, so a fleet-wide lookup is
 * not the slow query — it is the one that throws. A driver order resolves
 * this over the whole filtered candidate set, not over a page, so it is
 * reached with thousands of ids.
 */
const ID_BATCH = 500;

/**
 * Who is behind the wheel right now, per vehicle.
 *
 * The open assignment interval answers; with none there is no driver at all.
 * One query per batch of ids for any number of vehicles, never per vehicle.
 *
 * Scoping is the caller's. Every id handed in comes from a `where` that
 * already carries `organizationId`, and an assignment is only ever written
 * against a driver of the vehicle's own organization — the manual route looks
 * the driver up by `{ id, organizationId }`, the webhook resolves the driver
 * key per organization — so no cross-tenant name can arrive through here.
 */
export async function getCurrentDrivers(
  prisma: PrismaClient,
  vehicleIds: string[]
): Promise<Map<string, CurrentDriver | null>> {
  const ids = [...new Set(vehicleIds)];
  const result = new Map<string, CurrentDriver | null>(ids.map((id) => [id, null]));
  if (ids.length === 0) return result;

  for (let offset = 0; offset < ids.length; offset += ID_BATCH) {
    const batch = ids.slice(offset, offset + ID_BATCH);

    const open = await prisma.driverAssignment.findMany({
      where: { vehicleId: { in: batch }, endedAt: null },
      select: {
        vehicleId: true,
        beganAt: true,
        source: true,
        Driver: { select: { id: true, name: true } },
      },
    });
    for (const row of open) {
      result.set(row.vehicleId, {
        id: row.Driver.id,
        name: row.Driver.name,
        since: row.beganAt.toISOString(),
        source: row.source,
      });
    }
  }

  return result;
}
