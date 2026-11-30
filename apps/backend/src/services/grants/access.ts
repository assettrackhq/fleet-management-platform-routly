import type { FastifyInstance } from 'fastify';
import { forbidden, notFound } from '../../utils/httpErrors.js';

/**
 * Resolve the grant-target user, enforcing tenant isolation and the rule that a
 * MANAGER may only manage grants for USER-role accounts in its own org.
 * ADMIN / SUPER_ADMIN may manage grants for any USER in their org too — grants
 * only ever change visibility for non-privileged (USER) accounts.
 */
export async function resolveTargetUser(
  fastify: FastifyInstance,
  organizationId: string | undefined,
  userId: string
): Promise<{ id: string }> {
  const user = await fastify.prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, organizationId: true, role: true },
  });

  if (!user || (organizationId && user.organizationId !== organizationId)) {
    notFound('User not found');
  }

  // Grants only apply to USER-role accounts; privileged roles are never
  // grant-restricted, so managing grants for them is rejected outright.
  if (user.role !== 'USER') {
    forbidden('Grants can only be managed for USER-role accounts');
  }

  return { id: user.id };
}

export async function assertVehicleInOrg(
  fastify: FastifyInstance,
  organizationId: string | undefined,
  vehicleId: string
): Promise<void> {
  const vehicle = await fastify.prisma.vehicle.findUnique({
    where: { id: vehicleId },
    select: { organizationId: true },
  });
  if (!vehicle || (organizationId && vehicle.organizationId !== organizationId)) {
    notFound('Vehicle not found');
  }
}

export async function assertGroupInOrg(
  fastify: FastifyInstance,
  organizationId: string | undefined,
  groupId: string
): Promise<void> {
  const group = await fastify.prisma.group.findUnique({
    where: { id: groupId },
    select: { organizationId: true },
  });
  if (!group || (organizationId && group.organizationId !== organizationId)) {
    notFound('Group not found');
  }
}
