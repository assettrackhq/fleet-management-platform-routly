import type { Prisma, PrismaClient } from '@prisma/client';

const WITH_DRIVER_AND_VEHICLE = {
  Driver: { select: { id: true, name: true } },
  Vehicle: { select: { id: true, name: true, plateNumber: true } },
} as const;

/** One page of activities, newest first, and how many match in all. */
export async function listActivitiesPage(
  prisma: PrismaClient,
  where: Prisma.ActivityWhereInput,
  page: number,
  limit: number
) {
  const [total, data] = await Promise.all([
    prisma.activity.count({ where }),
    prisma.activity.findMany({
      where,
      orderBy: { begin: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
      include: { ...WITH_DRIVER_AND_VEHICLE, expenses: true },
    }),
  ]);
  return { total, data };
}

/** Tenant scope: an activity belongs to an organisation through its vehicle. */
export function findActivityDetail(prisma: PrismaClient, id: string, organizationId: string) {
  return prisma.activity.findFirst({
    where: { id, Vehicle: { organizationId } },
    include: WITH_DRIVER_AND_VEHICLE,
  });
}

export function findActivityInOrganization(
  prisma: PrismaClient,
  id: string,
  organizationId: string
) {
  return prisma.activity.findFirst({ where: { id, Vehicle: { organizationId } } });
}

export function findDriverInOrganization(
  prisma: PrismaClient,
  driverId: string,
  organizationId: string
) {
  return prisma.driver.findFirst({ where: { id: driverId, organizationId } });
}

export function updateActivity(prisma: PrismaClient, id: string, data: Prisma.ActivityUpdateInput) {
  return prisma.activity.update({ where: { id }, data });
}

export function findVehicleName(prisma: PrismaClient, vehicleId: string) {
  return prisma.vehicle.findUnique({ where: { id: vehicleId }, select: { name: true } });
}
