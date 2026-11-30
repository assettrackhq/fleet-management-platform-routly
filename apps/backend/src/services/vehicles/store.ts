import type { Prisma } from '@prisma/client';
import type { CustomFieldValues } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { badRequest } from '../../utils/httpErrors.js';
import { lockCustomFields, validateCustomFields } from '../customFields/index.js';
import { CURRENT_DRIVER, currentDriverOf, withCurrentDriver } from '../drivers/currentDriver.js';
import { DriverAssignmentService } from '../drivers/DriverAssignmentService.js';

/** The vehicle with its group and its current driver (`driverId`, `driver`) flattened on. */
const VEHICLE_RELATIONS = { group: true, ...CURRENT_DRIVER } as const;

export async function findVehicle(fastify: FastifyInstance, id: string) {
  const row = await fastify.prisma.vehicle.findUnique({
    where: { id },
    include: currentDriverOf({ id: true }),
  });
  return row && withCurrentDriver(row);
}

/**
 * The saved vehicle, with its driver as it now stands. A `driverId` in the
 * request is a manual assignment that begins now; `undefined` leaves the
 * driver alone.
 */
async function settleDriver(
  fastify: FastifyInstance,
  vehicleId: string,
  driverId: string | null | undefined
) {
  if (driverId !== undefined) {
    await new DriverAssignmentService(fastify.prisma).apply({
      vehicleId,
      driverId,
      at: new Date(),
      source: 'MANUAL',
    });
  }
  const row = await fastify.prisma.vehicle.findUniqueOrThrow({
    where: { id: vehicleId },
    include: VEHICLE_RELATIONS,
  });
  return withCurrentDriver(row);
}

/**
 * Scoped to the caller's organisation, not merely checked to exist. An
 * unscoped lookup let a vehicle in one tenant be attached to a driver or a
 * group in another, and answered "found" for an id the caller should not
 * be able to confirm the existence of.
 */
export async function assertDriverAndGroupInOrganization(
  fastify: FastifyInstance,
  organizationId: string,
  refs: { driverId?: string | null; groupId?: string | null }
): Promise<void> {
  if (refs.driverId) {
    const driver = await fastify.prisma.driver.findFirst({
      where: { id: refs.driverId, organizationId },
      select: { id: true },
    });
    if (!driver) badRequest('Driver not found');
  }

  if (refs.groupId) {
    const group = await fastify.prisma.group.findFirst({
      where: { id: refs.groupId, organizationId },
      select: { id: true },
    });
    if (!group) badRequest('Group not found');
  }
}

export async function createVehicle(
  fastify: FastifyInstance,
  organizationId: string,
  input: Omit<Prisma.VehicleCreateInput, 'customFields'>,
  customFields: CustomFieldValues,
  driverId?: string | null
) {
  const created = await fastify.prisma.$transaction(async (tx) => {
    await lockCustomFields(tx, organizationId);
    return tx.vehicle.create({
      data: {
        ...input,
        customFields: await validateCustomFields(tx, organizationId, customFields),
      },
      select: { id: true },
    });
  });
  return settleDriver(fastify, created.id, driverId ?? undefined);
}

export async function updateVehicle(
  fastify: FastifyInstance,
  organizationId: string,
  id: string,
  updateData: Prisma.VehicleUpdateInput,
  customFields: CustomFieldValues | undefined,
  driverId?: string | null
) {
  const mutation = {
    where: { id, organizationId },
    data: updateData,
    select: { id: true },
  } as const;
  if (customFields === undefined) await fastify.prisma.vehicle.update(mutation);
  else {
    await fastify.prisma.$transaction(async (tx) => {
      await lockCustomFields(tx, organizationId);
      updateData.customFields = await validateCustomFields(tx, organizationId, customFields);
      return tx.vehicle.update(mutation);
    });
  }
  return settleDriver(fastify, id, driverId);
}

export async function setVehicleActive(fastify: FastifyInstance, id: string, isActive: boolean) {
  await fastify.prisma.vehicle.update({
    where: { id },
    data: { archivedAt: isActive ? null : new Date() },
    select: { id: true },
  });
  return settleDriver(fastify, id, undefined);
}

export async function deactivateVehicle(fastify: FastifyInstance, id: string): Promise<void> {
  await fastify.prisma.vehicle.update({ where: { id }, data: { archivedAt: new Date() } });
}

export async function grantVehicleToUser(
  fastify: FastifyInstance,
  grant: { userId: string; vehicleId: string; organizationId: string }
): Promise<void> {
  await fastify.prisma.userVehicleGrant.upsert({
    where: { userId_vehicleId: { userId: grant.userId, vehicleId: grant.vehicleId } },
    update: {},
    create: grant,
  });
}
