import type { FastifyInstance, FastifyRequest } from 'fastify';
import { UNRESTRICTED_ROLES } from '../../lib/rbac/accessControl.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { forbidden, notFound } from '../../utils/httpErrors.js';

/** The row, or 404 when it is missing, foreign, or on an unseen vehicle. */
export async function assertRecord(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  id: string
) {
  const record = await fastify.prisma.maintenanceRecord.findFirst({
    where: { id, organizationId },
    include: { Vehicle: { select: { id: true, name: true, plateNumber: true } } },
  });
  if (!record) notFound('Service record not found');
  if (!(await canAccessVehicle(fastify, request, record.vehicleId))) {
    notFound('Service record not found');
  }
  return record;
}

/**
 * Who may change a row: managers anything they can see, a USER only
 * their own rows. Reading stays open — a driver should see that the van is
 * overdue — but rewriting someone else's history is a manager's call.
 */
export async function assertRecordOwnership(
  fastify: FastifyInstance,
  request: FastifyRequest,
  record: { createdById: string | null }
): Promise<void> {
  const userId = request.userId;
  if (!userId) {
    forbidden('Authentication required');
    return;
  }
  const user = await fastify.prisma.user.findUnique({
    where: { id: userId },
    select: { role: true },
  });
  if (!user) {
    forbidden('Authentication required');
    return;
  }
  if ((UNRESTRICTED_ROLES as readonly string[]).includes(user.role)) return;
  if (record.createdById && record.createdById === userId) return;
  forbidden('You can only change your own service records');
}

/**
 * 404 unless the plan exists in this organisation and belongs to the record's
 * vehicle. A record linked to another truck's plan would move that truck's
 * origin with this truck's odometer; one linked to another organisation's
 * plan would move a plan the caller cannot even see.
 */
export async function assertPlanOfVehicle(
  fastify: FastifyInstance,
  organizationId: string,
  planId: string,
  vehicleId: string
): Promise<void> {
  const plan = await fastify.prisma.maintenancePlan.findFirst({
    where: { id: planId, organizationId, vehicleId },
    select: { id: true },
  });
  if (!plan) notFound('Service plan not found');
}

export async function assertVehicle(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  vehicleId: string
): Promise<void> {
  const vehicle = await fastify.prisma.vehicle.findFirst({
    where: { id: vehicleId, organizationId },
    select: { id: true },
  });
  if (!vehicle) notFound('Vehicle not found');
  if (!(await canAccessVehicle(fastify, request, vehicleId))) notFound('Vehicle not found');
}

/** A template's group must be the organisation's own: 404 otherwise. */
export async function assertGroup(
  fastify: FastifyInstance,
  organizationId: string,
  groupId: string | null | undefined
): Promise<void> {
  if (!groupId) return;
  const group = await fastify.prisma.group.findFirst({
    where: { id: groupId, organizationId },
    select: { id: true },
  });
  if (!group) notFound('Group not found');
}
