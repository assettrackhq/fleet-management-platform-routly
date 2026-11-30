import type { PrismaClient } from '@prisma/client';
import { flattenTrip, TRIP_DETAIL, TRIP_WHERE } from './tripShape.js';

/** Tenant scope: a trip belongs to an organisation through its vehicle. */
export async function findTripInOrganization(
  prisma: PrismaClient,
  id: string,
  organizationId: string
) {
  const row = await prisma.activity.findFirst({
    where: { ...TRIP_WHERE, id, Vehicle: { organizationId } },
    include: TRIP_DETAIL,
  });
  return row ? flattenTrip(row) : null;
}

export async function findTripDetail(prisma: PrismaClient, id: string, organizationId: string) {
  const row = await prisma.activity.findFirst({
    where: { ...TRIP_WHERE, id, Vehicle: { organizationId } },
    include: {
      tripDetail: true,
      Vehicle: {
        select: {
          id: true,
          name: true,
          plateNumber: true,
        },
      },
      Driver: { select: { id: true, name: true, phone: true, email: true } },
      expenses: { orderBy: { createdAt: 'asc' } },
    },
  });
  return row ? flattenTrip(row) : null;
}
