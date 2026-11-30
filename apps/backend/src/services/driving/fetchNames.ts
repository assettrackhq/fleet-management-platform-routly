import type { PrismaClient } from '@prisma/client';
import type { DrivingNames } from './fetchTypes.js';

/** Display names for the rows that survived — one batched read per table. */
export async function fetchNames(
  prisma: PrismaClient,
  rows: Array<{ vehicleId: string; driverId: string | null; type?: string }>
): Promise<DrivingNames> {
  const vehicleIds = [...new Set(rows.map((r) => r.vehicleId))];
  const driverIds = [...new Set(rows.map((r) => r.driverId).filter((id) => id !== null))];
  const slugs = [...new Set(rows.map((r) => r.type).filter((t) => t !== undefined))];

  const [vehicles, drivers, configs] = await Promise.all([
    vehicleIds.length > 0
      ? prisma.vehicle.findMany({
          where: { id: { in: vehicleIds } },
          select: { id: true, name: true, plateNumber: true },
        })
      : [],
    driverIds.length > 0
      ? prisma.driver.findMany({
          where: { id: { in: driverIds } },
          select: { id: true, name: true },
        })
      : [],
    slugs.length > 0
      ? prisma.eventTypeConfig.findMany({
          where: { slug: { in: slugs } },
          select: { slug: true, name: true },
        })
      : [],
  ]);

  return {
    vehicleNames: new Map(
      vehicles.map((v) => [v.id, { name: v.name, plateNumber: v.plateNumber }])
    ),
    driverNames: new Map(drivers.map((d) => [d.id, d.name])),
    criterionNames: new Map(configs.map((c) => [c.slug, c.name])),
  };
}
