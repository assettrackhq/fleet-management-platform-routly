import type { PrismaClient } from '@prisma/client';
import { AnalysisProfileService } from '../analysis-config/AnalysisProfileService.js';
import { updateTrip } from '../trip-detection/tripActivity.js';
import { flattenTrip, TRIP_DETAIL } from './tripShape.js';

export function findDriverInOrganization(
  prisma: PrismaClient,
  driverId: string,
  organizationId: string
) {
  return prisma.driver.findFirst({ where: { id: driverId, organizationId } });
}

export function findDriverContact(prisma: PrismaClient, driverId: string) {
  return prisma.driver.findUnique({
    where: { id: driverId },
    select: { id: true, name: true, phone: true, email: true },
  });
}

/**
 * Reattributes a trip to `driverId`, or to nobody: the trip row, its trip
 * Activity and every violation Activity of the vehicle inside the trip window.
 */
export async function overrideTripDriver(
  prisma: PrismaClient,
  trip: { id: string; vehicleId: string },
  driverId: string | null
) {
  // Violation criteria as configured for this vehicle, so the manual
  // correction follows profile overrides rather than a hardcoded list.
  const profile = await new AnalysisProfileService(prisma).getProfile(
    'calculators',
    trip.vehicleId
  );
  const scoringSlugs = Object.entries(
    (profile.config ?? {}) as Record<string, { scoring?: unknown }>
  )
    .filter(([, doc]) => doc?.scoring != null)
    .map(([slug]) => slug);

  return prisma.$transaction(async (tx) => {
    // Clearing is a choice too: either way the driver is no longer ingest's.
    await updateTrip(tx, trip.id, { driverId, driverOverridden: true });
    const updated = flattenTrip(
      await tx.activity.findUniqueOrThrow({
        where: { id: trip.id },
        include: {
          ...TRIP_DETAIL,
          Vehicle: { select: { id: true, name: true, plateNumber: true } },
        },
      })
    );

    // Without the Activity updates the score would keep charging the previous driver.
    const window = {
      begin: { lte: updated.endTime },
      OR: [{ end: null }, { end: { gte: updated.startTime } }],
    };
    await tx.activity.updateMany({
      where: { vehicleId: updated.vehicleId, type: 'trip', ...window },
      data: { driverId },
    });
    await tx.activity.updateMany({
      where: { vehicleId: updated.vehicleId, type: { in: scoringSlugs }, ...window },
      data: { driverId },
    });

    return updated;
  });
}
