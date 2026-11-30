import type { PrismaClient } from '@prisma/client';
import { driverAt } from '../calculators/engine/drivers.js';
import { tripDriver, verifiedDrivers } from '../drivers/tripDriver.js';

/**
 * The driver ingest would have given each trip a recalculation creates (#215).
 * Ingest asks who the driver key identified at that moment; a recalculation
 * runs later, so it asks the assignment history who was driving when the trip
 * began — the same history the interval engine attributes Activity rows by —
 * and a trip nobody was assigned to has no driver.
 */
export async function tripDriversAt(
  prisma: PrismaClient,
  vehicleId: string,
  starts: Date[]
): Promise<(start: Date) => string | null> {
  const vehicle = await prisma.vehicle.findUnique({
    where: { id: vehicleId },
    select: { organizationId: true },
  });
  if (!vehicle || starts.length === 0) return () => null;

  const times = starts.map((s) => s.getTime());
  const spans = await prisma.driverAssignment.findMany({
    where: {
      vehicleId,
      beganAt: { lte: new Date(Math.max(...times)) },
      OR: [{ endedAt: null }, { endedAt: { gt: new Date(Math.min(...times)) } }],
    },
    select: { driverId: true, beganAt: true, endedAt: true },
    orderBy: { beganAt: 'desc' },
  });
  const verified = await verifiedDrivers(
    prisma,
    spans.map((s) => s.driverId)
  );
  return (start) => tripDriver(driverAt(spans, start), { ...vehicle, driverId: null }, verified);
}
