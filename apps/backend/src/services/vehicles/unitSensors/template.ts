import { SensorTemplateSchema } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { badRequest, notFound } from '../../../utils/httpErrors.js';

/** The type named, or the one the unit's device has. */
export async function findSensorTemplate(
  fastify: FastifyInstance,
  vehicleId: string,
  deviceTypeId?: string
) {
  const typeId =
    deviceTypeId ??
    (
      await fastify.prisma.device.findFirst({
        where: { assignments: { some: { vehicleId, endedAt: null } } },
        select: { deviceTypeId: true },
      })
    )?.deviceTypeId;
  if (!typeId) badRequest('This unit has no device with a type; name the device type to apply');
  const type = await fastify.prisma.deviceType.findUnique({ where: { id: typeId } });
  if (!type) notFound('Device type not found');
  const template = SensorTemplateSchema.safeParse(type.sensorTemplate);
  if (!template.success || template.data.length === 0) {
    badRequest(`${type.vendor} ${type.model} has no sensor template`);
  }
  return { type, entries: template.data };
}
