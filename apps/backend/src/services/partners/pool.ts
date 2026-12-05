import type { FastifyInstance } from 'fastify';
import { assignDevice } from '../../../scripts/lib/deviceAssignments.js';
import { deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';
import { deviceSelect, presentPoolDevice } from './selects.js';

export function listPartnerChannels(fastify: FastifyInstance, partnerId: string) {
  return fastify.prisma.partnerChannel.findMany({
    where: { partnerId },
    orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    select: {
      id: true,
      providerChannelId: true,
      name: true,
      protocolName: true,
      isActive: true,
      syncedAt: true,
      _count: { select: { devices: true } },
    },
  });
}

export interface PoolFilter {
  state?: 'free' | 'allocated';
  organizationId?: string;
  search?: string;
}

export function listPoolDevices(fastify: FastifyInstance, partnerId: string, query: PoolFilter) {
  return fastify.prisma.device
    .findMany({
      where: {
        partnerId,
        ...(query.state === 'free' && { organizationId: null }),
        ...(query.state === 'allocated' && { organizationId: { not: null } }),
        ...(query.organizationId && { organizationId: query.organizationId }),
        ...(query.search && {
          OR: [
            { name: { contains: query.search, mode: 'insensitive' as const } },
            { ident: { contains: query.search, mode: 'insensitive' as const } },
            { providerDeviceId: { contains: query.search } },
          ],
        }),
      },
      orderBy: [{ allocatedAt: 'asc' }, { name: 'asc' }],
      select: deviceSelect,
    })
    .then((rows) => rows.map(presentPoolDevice));
}

export function findPoolDevice(fastify: FastifyInstance, partnerId: string, deviceId: string) {
  return fastify.prisma.device.findFirst({ where: { id: deviceId, partnerId } });
}

export async function findAllocatedPoolDevice(
  fastify: FastifyInstance,
  partnerId: string,
  deviceId: string
) {
  const row = await fastify.prisma.device.findFirst({
    where: { id: deviceId, partnerId },
    include: {
      organization: { select: { id: true, name: true } },
      assignments: { where: { endedAt: null }, take: 1, select: { vehicleId: true } },
    },
  });
  return row && { ...row, vehicleId: row.assignments[0]?.vehicleId ?? null };
}

export function findAllocationTarget(fastify: FastifyInstance, organizationId: string) {
  return fastify.prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true, name: true, partnerId: true },
  });
}

export function findGroupInOrganization(
  fastify: FastifyInstance,
  groupId: string,
  organizationId: string
) {
  return fastify.prisma.group.findFirst({
    where: { id: groupId, organizationId },
    select: { id: true },
  });
}

export interface AllocationInput {
  name: string;
  plateNumber: string;
  assetClass?: 'POWERED' | 'UNPOWERED' | null;
  groupId?: string | null;
}

/** A vehicle in the customer's organization, the pool device handed to it and put in that vehicle. */
export async function allocatePoolDevice(
  fastify: FastifyInstance,
  device: { id: string },
  organizationId: string,
  data: AllocationInput
) {
  const allocatedAt = new Date();
  return fastify.prisma.$transaction(async (tx) => {
    const vehicle = await tx.vehicle.create({
      data: {
        name: data.name,
        plateNumber: data.plateNumber,
        assetClass: data.assetClass ?? undefined,
        groupId: data.groupId ?? undefined,
        organizationId,
      },
    });
    const allocated = await tx.device.update({
      where: { id: device.id },
      data: { organizationId, provider: 'flespi', allocatedAt },
      select: { ...deviceSelect, ...deviceIdentitySelect.select },
    });
    // Begins now, not at the epoch: whatever this box sent to its previous
    // owners is not this customer's to read.
    await assignDevice(tx, {
      organizationId,
      deviceId: device.id,
      vehicleId: vehicle.id,
      at: allocatedAt,
      fresh: true,
    });
    const { device: _tracker, ...presentedVehicle } = withDeviceIdentity({
      ...vehicle,
      deviceAssignments: [{ device: allocated }],
    });
    return {
      vehicle: presentedVehicle,
      allocated: presentPoolDevice({
        ...allocated,
        assignments: [{ vehicle: { ...vehicle } }],
      }),
    };
  });
}

/** Free the pool device, end its assignment and keep the vehicle's history. */
export async function deallocatePoolDevice(
  fastify: FastifyInstance,
  deviceId: string,
  vehicleId: string
): Promise<void> {
  await fastify.prisma.$transaction([
    fastify.prisma.deviceAssignment.updateMany({
      where: { deviceId, endedAt: null },
      data: { endedAt: new Date() },
    }),
    fastify.prisma.vehicle.update({ where: { id: vehicleId }, data: { archivedAt: new Date() } }),
    // Secrets are sealed under the customer's tenant; they go with the hand-back.
    fastify.prisma.deviceSecret.deleteMany({ where: { deviceId } }),
    fastify.prisma.device.update({
      where: { id: deviceId },
      data: { organizationId: null, allocatedAt: null },
    }),
  ]);
}
