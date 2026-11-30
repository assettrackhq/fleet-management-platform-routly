import type { PrismaClient } from '@prisma/client';
import { type TripPatch, updateTrip } from '../trip-detection/tripActivity.js';
import { flattenTrip, TRIP_DETAIL } from './tripShape.js';

export function updateTripMetadata(prisma: PrismaClient, id: string, data: TripPatch) {
  return prisma.$transaction(async (tx) => {
    await updateTrip(tx, id, data);
    const row = await tx.activity.findUniqueOrThrow({
      where: { id },
      include: {
        ...TRIP_DETAIL,
        Vehicle: { select: { id: true, name: true, plateNumber: true } },
      },
    });
    return flattenTrip(row);
  });
}
