import type { FastifyInstance, FastifyRequest } from 'fastify';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { notFound } from '../../utils/httpErrors.js';
import { deviceIdentitySelect, withDeviceIdentity } from '../devices/identity.js';
import { findVehicleInOrganization } from './lookup.js';

/** The vehicle exists in this organisation and the caller may see it; 404 otherwise. */
export async function assertVehicle(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  vehicleId: string
): Promise<void> {
  const vehicle = await findVehicleInOrganization(fastify, vehicleId, organizationId);
  if (!vehicle) notFound('Vehicle not found');
  if (!(await canAccessVehicle(fastify, request, vehicleId))) notFound('Vehicle not found');
}

/**
 * The vehicle a data route reads, or a 404.
 *
 * Another organisation's vehicle and one outside the caller's grant answer
 * the same 404 as one that does not exist, as every vehicle route does, so the
 * status code cannot be used to probe for ids.
 */
export async function loadVehicle(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string | undefined,
  id: string
) {
  const vehicle = await fastify.prisma.vehicle
    .findUnique({
      where: { id },
      select: {
        deviceAssignments: {
          where: { endedAt: null },
          take: 1,
          select: { beganAt: true, device: deviceIdentitySelect },
        },
        id: true,
        organizationId: true,
        assetClass: true,
      },
    })
    .then((row) =>
      row
        ? { ...withDeviceIdentity(row), deviceSince: row.deviceAssignments[0]?.beganAt ?? null }
        : null
    );

  if (!vehicle || vehicle.organizationId !== organizationId) notFound('Vehicle not found');
  if (!(await canAccessVehicle(fastify, request, id))) notFound('Vehicle not found');
  return vehicle;
}
