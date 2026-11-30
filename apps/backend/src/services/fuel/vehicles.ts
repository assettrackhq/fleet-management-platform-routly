import type { Prisma, PrismaClient } from '@prisma/client';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';
import { currentDriverOf, withCurrentDriver } from '../drivers/currentDriver.js';
import { SENSOR_ROW_SELECT } from '../sensors/unit/index.js';

export async function fuelOverviewVehicles(
  prisma: PrismaClient,
  where: Prisma.VehicleWhereInput,
  page: number,
  limit: number
) {
  return Promise.all([
    prisma.vehicle.count({ where }),
    prisma.vehicle
      .findMany({
        where,
        include: {
          ...currentDeviceOf({
            ...deviceIdentitySelect.select,
            deviceType: { select: { protocol: true } },
          }),
          ...currentDriverOf({ id: true, name: true }),
          group: { select: { id: true, name: true } },
          sensors: { select: SENSOR_ROW_SELECT },
        },
        orderBy: { name: 'asc' },
        skip: (page - 1) * limit,
        take: limit,
      })
      .then((rows) => rows.map((row) => withCurrentDriver(withDeviceIdentity(row)))),
  ]);
}

export async function fuelQualityVehicles(prisma: PrismaClient, where: Prisma.VehicleWhereInput) {
  return prisma.vehicle
    .findMany({
      where,
      select: {
        ...currentDeviceOf({
          ...deviceIdentitySelect.select,
          deviceType: { select: { protocol: true } },
        }),
        id: true,
        name: true,
        ownSensors: true,
        sensors: { select: SENSOR_ROW_SELECT },
        fuelTankVolume: true,
      },
    })
    .then((rows) => rows.map(withDeviceIdentity));
}

export async function fuelTimeseriesVehicle(
  prisma: PrismaClient,
  vehicleId: string,
  organizationId: string
) {
  return prisma.vehicle
    .findFirst({
      where: { id: vehicleId, organizationId },
      select: {
        ...currentDeviceOf(deviceIdentitySelect.select),
        id: true,
        name: true,
        assetClass: true,
      },
    })
    .then((row) => (row ? withDeviceIdentity(row) : null));
}
