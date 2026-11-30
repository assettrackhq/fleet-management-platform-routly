import type { Prisma, PrismaClient } from '@prisma/client';

const VEHICLE_BRIEF = { select: { id: true, name: true, plateNumber: true } } as const;

/** One page of events, newest first, with the vehicle's name and plate. */
export async function listEventsWithVehicle(
  prisma: PrismaClient,
  where: Prisma.EventWhereInput,
  page: number,
  limit: number
) {
  const total = await prisma.event.count({ where });
  const events = await prisma.event.findMany({
    where,
    include: { Vehicle: VEHICLE_BRIEF },
    orderBy: { timestamp: 'desc' },
    skip: (page - 1) * limit,
    take: limit,
  });
  return { total, events };
}

/** One page of a single vehicle's events, newest first. */
export async function listVehicleEventsPage(
  prisma: PrismaClient,
  where: Prisma.EventWhereInput,
  page: number,
  limit: number
) {
  const total = await prisma.event.count({ where });
  const events = await prisma.event.findMany({
    where,
    orderBy: { timestamp: 'desc' },
    skip: (page - 1) * limit,
    take: limit,
  });
  return { total, events };
}

/** Event counts per type; keys are event types. */
export async function countEventsByType(prisma: PrismaClient, where: Prisma.EventWhereInput) {
  const grouped = await prisma.event.groupBy({ by: ['type'], where, _count: { type: true } });
  const counts: Record<string, number> = {};
  for (const item of grouped) counts[item.type] = item._count.type;
  return counts;
}

export function findEventDetail(prisma: PrismaClient, id: string) {
  return prisma.event.findFirst({
    where: { id },
    include: {
      Vehicle: { select: { id: true, name: true, plateNumber: true, organizationId: true } },
    },
  });
}

export function findVehicleOwner(prisma: PrismaClient, id: string) {
  return prisma.vehicle.findUnique({ where: { id }, select: { id: true, organizationId: true } });
}

export function listEventTypeConfigs(
  prisma: PrismaClient,
  where: Prisma.EventTypeConfigWhereInput
) {
  return prisma.eventTypeConfig.findMany({
    where,
    orderBy: [{ domain: 'asc' }, { name: 'asc' }],
  });
}
