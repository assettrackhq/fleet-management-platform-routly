import type { FastifyInstance } from 'fastify';

/** Active USER-role accounts of an organization, the only valid grant targets. */
export function listGrantableUsers(fastify: FastifyInstance, organizationId: string) {
  return fastify.prisma.user.findMany({
    where: { organizationId, role: 'USER', archivedAt: null },
    select: { id: true, name: true, email: true },
    orderBy: [{ name: 'asc' }, { email: 'asc' }],
  });
}

export async function listUserGrants(
  fastify: FastifyInstance,
  userId: string,
  organizationId: string
) {
  const [vehicleGrants, groupGrants] = await Promise.all([
    fastify.prisma.userVehicleGrant.findMany({
      where: { userId, organizationId },
      select: {
        id: true,
        vehicleId: true,
        createdAt: true,
        vehicle: { select: { id: true, name: true, plateNumber: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
    fastify.prisma.userGroupGrant.findMany({
      where: { userId, organizationId },
      select: {
        id: true,
        groupId: true,
        createdAt: true,
        group: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    }),
  ]);
  return { vehicleGrants, groupGrants };
}

export function grantVehicle(
  fastify: FastifyInstance,
  userId: string,
  vehicleId: string,
  organizationId: string
) {
  return fastify.prisma.userVehicleGrant.upsert({
    where: { userId_vehicleId: { userId, vehicleId } },
    update: {},
    create: { userId, vehicleId, organizationId },
  });
}

export function grantGroup(
  fastify: FastifyInstance,
  userId: string,
  groupId: string,
  organizationId: string
) {
  return fastify.prisma.userGroupGrant.upsert({
    where: { userId_groupId: { userId, groupId } },
    update: {},
    create: { userId, groupId, organizationId },
  });
}

/** Number of grants removed. */
export async function revokeVehicleGrant(
  fastify: FastifyInstance,
  userId: string,
  vehicleId: string,
  organizationId: string
) {
  const result = await fastify.prisma.userVehicleGrant.deleteMany({
    where: { userId, vehicleId, organizationId },
  });
  return result.count;
}

/** Number of grants removed. */
export async function revokeGroupGrant(
  fastify: FastifyInstance,
  userId: string,
  groupId: string,
  organizationId: string
) {
  const result = await fastify.prisma.userGroupGrant.deleteMany({
    where: { userId, groupId, organizationId },
  });
  return result.count;
}
