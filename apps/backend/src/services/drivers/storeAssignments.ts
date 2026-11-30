import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';

export interface AssignmentFilter {
  vehicleId?: string;
  driverId?: string;
  from?: Date;
  to?: Date;
  limit: number;
}

/** Overlap rather than containment: an assignment still open at window start was in force. */
export async function listAssignments(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  params: AssignmentFilter
) {
  const where: Prisma.DriverAssignmentWhereInput = {
    Vehicle: { organizationId },
    ...(params.driverId && { driverId: params.driverId }),
    ...(params.to && { beganAt: { lte: params.to } }),
    ...(params.from && { OR: [{ endedAt: null }, { endedAt: { gte: params.from } }] }),
  };

  const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  const vehicleIds = params.vehicleId ? [params.vehicleId] : accessibleIds;
  if (vehicleIds) {
    where.vehicleId = {
      in: accessibleIds ? vehicleIds.filter((id) => accessibleIds.includes(id)) : vehicleIds,
    };
  }

  const rows = await fastify.prisma.driverAssignment.findMany({
    where,
    orderBy: { beganAt: 'desc' },
    take: params.limit,
    include: {
      Driver: { select: { id: true, name: true } },
      Vehicle: { select: { id: true, name: true, plateNumber: true } },
    },
  });
  // The API has always called it `startedAt`.
  return rows.map(({ beganAt, ...row }) => ({ ...row, startedAt: beganAt }));
}
