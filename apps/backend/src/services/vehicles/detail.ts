import type { FastifyInstance } from 'fastify';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';
import { CURRENT_DRIVER, withCurrentDriver } from '../drivers/currentDriver.js';

const deviceSelect = {
  ...deviceIdentitySelect.select,
  deviceTypeName: true,
  phone: true,
  channel: { select: { protocolName: true } },
  deviceType: { select: { vendor: true, model: true, protocol: true } },
} as const;

/** The vehicle with its driver, group and tracker, whichever organisation owns it. */
export function findVehicleDetail(fastify: FastifyInstance, id: string) {
  return fastify.prisma.vehicle
    .findUnique({
      where: { id },
      include: {
        ...CURRENT_DRIVER,
        group: true,
        ...currentDeviceOf(deviceSelect),
      },
    })
    .then((row) => (row ? withCurrentDriver(withDeviceIdentity(row)) : null));
}

export function recentVehicleEvents(fastify: FastifyInstance, vehicleId: string) {
  return fastify.prisma.event.findMany({
    where: { vehicleId },
    orderBy: { timestamp: 'desc' },
    take: 10,
  });
}
