import type { FastifyInstance, FastifyRequest } from 'fastify';
import { canAccessVehicle } from '../../../lib/rbac/index.js';
import { notFound } from '../../../utils/httpErrors.js';
import { currentDeviceOf, withCurrentDevice } from '../../devices/identity.js';

/** The vehicle a sensor route acts on: the caller's organisation and grant, or 404. */
export async function loadSensorVehicle(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string | undefined,
  id: string
) {
  const vehicle = await fastify.prisma.vehicle.findUnique({
    where: { id },
    select: {
      id: true,
      organizationId: true,
      ...currentDeviceOf({ deviceType: { select: { protocol: true } } }),
      ownSensors: true,
    },
  });
  if (!vehicle || vehicle.organizationId !== organizationId) notFound('Vehicle not found');
  if (!(await canAccessVehicle(fastify, request, id))) notFound('Vehicle not found');
  return withCurrentDevice(vehicle);
}

export type SensorVehicle = Awaited<ReturnType<typeof loadSensorVehicle>>;
