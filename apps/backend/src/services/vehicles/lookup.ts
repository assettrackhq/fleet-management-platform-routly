import type { FastifyInstance } from 'fastify';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';

export function findVehicleInOrganization(
  fastify: FastifyInstance,
  vehicleId: string,
  organizationId: string
) {
  return fastify.prisma.vehicle.findFirst({
    where: { id: vehicleId, organizationId },
    select: { id: true },
  });
}

/** Ids of an organization's vehicles, narrowed to `restrictTo` when the caller is scoped. */
export async function listVehicleIds(
  fastify: FastifyInstance,
  organizationId: string,
  restrictTo?: string[]
) {
  const vehicles = await fastify.prisma.vehicle.findMany({
    where: { organizationId, ...(restrictTo ? { id: { in: restrictTo } } : {}) },
    select: { id: true },
  });
  return vehicles.map((vehicle) => vehicle.id);
}

/** What the track route needs of a vehicle: its organisation, to check the caller's. */
export function findTrackVehicle(fastify: FastifyInstance, id: string) {
  return fastify.prisma.vehicle.findUnique({ where: { id }, select: { organizationId: true } });
}

/** What a sensor check needs of a vehicle: tracker identity, protocol and own sensors. */
export function findSensorCheckVehicle(fastify: FastifyInstance, id: string) {
  return fastify.prisma.vehicle
    .findUnique({
      where: { id },
      select: {
        ...currentDeviceOf({
          ...deviceIdentitySelect.select,
          deviceType: { select: { protocol: true } },
        }),
        id: true,
        name: true,
        organizationId: true,
        ownSensors: true,
      },
    })
    .then((row) => (row ? withDeviceIdentity(row) : null));
}
