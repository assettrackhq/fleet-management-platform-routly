import type { Prisma, PrismaClient } from '@prisma/client';
import { LIVE_VEHICLE_SELECT } from './liveRows.js';

/** Active vehicles by name; `take` is the cap plus one, so the caller can tell the view is partial. */
export function findLiveVehicles(
  prisma: PrismaClient,
  where: Prisma.VehicleWhereInput,
  take: number
) {
  return prisma.vehicle.findMany({
    where,
    select: LIVE_VEHICLE_SELECT,
    orderBy: { name: 'asc' },
    take,
  });
}
