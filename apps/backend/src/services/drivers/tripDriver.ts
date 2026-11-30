import type { PrismaClient } from '@prisma/client';

/** What a trip's driver falls back to: the vehicle's current assigned driver, within its organisation. */
export interface TripVehicle {
  organizationId: string;
  driverId: string | null;
}

/**
 * Of the drivers telemetry identified, the ones a trip may still be given:
 * they exist and are active. Keyed to their organisation, which
 * `tripDriver` checks against the vehicle's — an identification can be stale
 * after a driver was deleted or moved.
 */
export async function verifiedDrivers(
  prisma: PrismaClient,
  identified: Iterable<string | null | undefined>
): Promise<Map<string, string>> {
  const ids = [...new Set([...identified].filter((id): id is string => Boolean(id)))];
  if (ids.length === 0) return new Map();
  const rows = await prisma.driver.findMany({
    where: { id: { in: ids }, archivedAt: null },
    select: { id: true, organizationId: true },
  });
  return new Map(rows.map((d) => [d.id, d.organizationId]));
}

/**
 * The driver a detected trip is written with: the one telemetry identified,
 * when that driver is verified and belongs to the vehicle's organisation;
 * otherwise the vehicle's assigned driver, when it has one. Shared by ingest, which identifies by
 * the live driver key, and by a recalculation, which reads the assignment
 * history for when the trip began.
 */
export function tripDriver(
  identified: string | null | undefined,
  vehicle: TripVehicle | undefined,
  verified: Map<string, string>
): string | null {
  if (identified && vehicle && verified.get(identified) === vehicle.organizationId) {
    return identified;
  }
  return vehicle?.driverId ?? null;
}
