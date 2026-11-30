import { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { conflict } from '../../utils/httpErrors.js';

/** A second type with the same vendor and model is the only conflict a save can hit. */
function rethrowDuplicate(error: unknown): never {
  if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
    conflict('A device type with this vendor and model already exists');
  }
  throw error;
}

export interface DeviceTypeWrite {
  vendor: string;
  model: string;
  protocol?: string | null;
  propertySchema: unknown;
  parameterHints: unknown;
  sensorTemplate: unknown;
}

export function listDeviceTypes(fastify: FastifyInstance) {
  return fastify.prisma.deviceType.findMany({
    orderBy: [{ vendor: 'asc' }, { model: 'asc' }],
  });
}

export function createDeviceType(fastify: FastifyInstance, body: DeviceTypeWrite) {
  return fastify.prisma.deviceType
    .create({
      data: {
        ...body,
        propertySchema: body.propertySchema as Prisma.InputJsonValue,
        parameterHints: body.parameterHints as Prisma.InputJsonValue,
        protocol: body.protocol ?? null,
        sensorTemplate: body.sensorTemplate as Prisma.InputJsonValue,
      },
    })
    .catch(rethrowDuplicate);
}

export function findDeviceType(fastify: FastifyInstance, id: string) {
  return fastify.prisma.deviceType.findUnique({ where: { id } });
}

export function updateDeviceType(
  fastify: FastifyInstance,
  id: string,
  body: Partial<DeviceTypeWrite>
) {
  const { sensorTemplate, propertySchema, parameterHints, ...columns } = body;
  const data: Prisma.DeviceTypeUpdateInput = {
    ...columns,
    ...(propertySchema ? { propertySchema: propertySchema as Prisma.InputJsonValue } : {}),
    ...(parameterHints ? { parameterHints: parameterHints as Prisma.InputJsonValue } : {}),
    ...(sensorTemplate ? { sensorTemplate: sensorTemplate as Prisma.InputJsonValue } : {}),
  };
  return fastify.prisma.deviceType.update({ where: { id }, data }).catch(rethrowDuplicate);
}
