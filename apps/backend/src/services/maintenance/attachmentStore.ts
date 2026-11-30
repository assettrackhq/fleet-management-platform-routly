import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';

export function countAttachments(fastify: FastifyInstance, recordId: string) {
  return fastify.prisma.maintenanceAttachment.count({ where: { recordId } });
}

export function createAttachment(
  fastify: FastifyInstance,
  data: Prisma.MaintenanceAttachmentUncheckedCreateInput
) {
  return fastify.prisma.maintenanceAttachment.create({ data });
}

export async function deleteAttachment(fastify: FastifyInstance, id: string): Promise<void> {
  await fastify.prisma.maintenanceAttachment.delete({ where: { id } });
}

export function findAttachment(
  fastify: FastifyInstance,
  organizationId: string,
  recordId: string,
  id: string
) {
  return fastify.prisma.maintenanceAttachment.findFirst({
    where: { id, recordId, organizationId },
  });
}
