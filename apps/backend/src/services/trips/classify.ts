import type { PrismaClient, TripType } from '@prisma/client';
import { TRIP_WHERE } from './tripShape.js';

export async function findTripsToClassify(
  prisma: PrismaClient,
  tripIds: string[],
  organizationId: string
) {
  const rows = await prisma.activity.findMany({
    where: { ...TRIP_WHERE, id: { in: tripIds }, Vehicle: { organizationId } },
    select: {
      id: true,
      vehicleId: true,
      tripDetail: { select: { tripType: true } },
      Vehicle: { select: { name: true } },
    },
  });
  return rows.map(({ tripDetail, ...row }) => ({
    ...row,
    tripType: tripDetail?.tripType ?? ('UNCLASSIFIED' as const),
  }));
}

export function classifyTrips(
  prisma: PrismaClient,
  tripIds: string[],
  organizationId: string,
  tripType: TripType
) {
  return prisma.tripDetail.updateMany({
    where: { activityId: { in: tripIds }, Activity: { Vehicle: { organizationId } } },
    data: { tripType },
  });
}
