import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { badRequest } from '../../utils/httpErrors.js';
import { currentDeviceOf, deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';
import { currentDriverOf, withCurrentDriver } from '../drivers/currentDriver.js';
import { DriverAssignmentService } from '../drivers/DriverAssignmentService.js';

const vehicleSelect = {
  ...currentDeviceOf({
    ...deviceIdentitySelect.select,
    id: true,
    partnerId: true,
    allocatedAt: true,
  }),
  ...currentDriverOf({ id: true }),
  id: true,
  name: true,
  plateNumber: true,
  brand: true,
  model: true,
  year: true,
  color: true,
  vin: true,
  assetClass: true,
  fuelTankVolume: true,
  initialMileage: true,
  speedLimit: true,
  archivedAt: true,
  organizationId: true,
  groupId: true,
  createdAt: true,
  updatedAt: true,
} as const;

/** A group and a driver must belong to the same organisation as the vehicle. */
export async function assertRelationsBelong(
  fastify: FastifyInstance,
  organizationId: string,
  data: { groupId?: string | null; driverId?: string | null }
): Promise<void> {
  if (data.groupId) {
    const group = await fastify.prisma.group.findFirst({
      where: { id: data.groupId, organizationId },
      select: { id: true },
    });
    if (!group) badRequest('Group not found in this organisation');
  }

  if (data.driverId) {
    const driver = await fastify.prisma.driver.findFirst({
      where: { id: data.driverId, organizationId },
      select: { id: true },
    });
    if (!driver) badRequest('Driver not found in this organisation');
  }
}

/** An organisation's vehicles, groups and drivers, for the onboarding console. */
export function listOrganizationVehicles(fastify: FastifyInstance, organizationId: string) {
  return Promise.all([
    fastify.prisma.vehicle.findMany({
      where: { organizationId },
      orderBy: [{ archivedAt: { sort: 'asc', nulls: 'first' } }, { name: 'asc' }],
      select: vehicleSelect,
    }),
    fastify.prisma.group.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
    fastify.prisma.driver.findMany({
      where: { organizationId },
      orderBy: { name: 'asc' },
      select: { id: true, name: true },
    }),
  ]);
}

/** A driver on a vehicle is a manual assignment beginning now. */
async function settleDriver(fastify: FastifyInstance, vehicleId: string, driverId?: string | null) {
  if (driverId !== undefined) {
    await new DriverAssignmentService(fastify.prisma).apply({
      vehicleId,
      driverId,
      at: new Date(),
      source: 'MANUAL',
    });
  }
  return fastify.prisma.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    select: vehicleSelect,
  });
}

export async function createOrganizationVehicle(
  fastify: FastifyInstance,
  data: Prisma.VehicleUncheckedCreateInput,
  driverId?: string | null
) {
  const created = await fastify.prisma.vehicle.create({ data, select: { id: true } });
  return settleDriver(fastify, created.id, driverId ?? undefined);
}

export function findVehicleForAdmin(fastify: FastifyInstance, id: string) {
  return fastify.prisma.vehicle.findUnique({ where: { id }, select: vehicleSelect });
}

export async function updateVehicleForAdmin(
  fastify: FastifyInstance,
  id: string,
  data: Prisma.VehicleUncheckedUpdateInput,
  driverId?: string | null
) {
  await fastify.prisma.vehicle.update({ where: { id }, data, select: { id: true } });
  return settleDriver(fastify, id, driverId);
}

type AdminVehicleRow = Awaited<ReturnType<typeof findVehicleForAdmin>> & object;

/**
 * A vehicle as the console reads it: its tracker's identity flattened on, and
 * where the tracker came from. A device from a partner's pool has a `partnerId`;
 * `allocatedAt` is when it was handed over.
 */
export function presentAdminVehicle(row: AdminVehicleRow) {
  const flat = withCurrentDriver(withDeviceIdentity(row));
  const pool = flat.device?.partnerId ? flat.device : null;
  const { device: _device, driver: _driver, ...rest } = flat;
  return {
    ...rest,
    allocatedAt: pool?.allocatedAt ?? null,
    PartnerDevice: pool
      ? { id: pool.id, partnerId: pool.partnerId, providerDeviceId: pool.providerDeviceId }
      : null,
  };
}
