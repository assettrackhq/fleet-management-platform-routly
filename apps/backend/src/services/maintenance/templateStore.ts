import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { propagateToFollowers, type SharedPatch } from './templateFollowers.js';

export const TEMPLATE_INCLUDE = { Group: { select: { id: true, name: true } } } as const;

export function listTemplates(fastify: FastifyInstance, organizationId: string) {
  return fastify.prisma.maintenancePlanTemplate.findMany({
    where: { organizationId },
    include: TEMPLATE_INCLUDE,
    orderBy: { name: 'asc' },
  });
}

export function findTemplate(fastify: FastifyInstance, organizationId: string, id: string) {
  return fastify.prisma.maintenancePlanTemplate.findFirst({ where: { id, organizationId } });
}

export function createTemplate(
  fastify: FastifyInstance,
  data: Prisma.MaintenancePlanTemplateUncheckedCreateInput
) {
  return fastify.prisma.maintenancePlanTemplate.create({ data, include: TEMPLATE_INCLUDE });
}

/** Updates the template; with `follow`, the plans still tracking its old values move too. */
export function updateTemplate(
  fastify: FastifyInstance,
  id: string,
  data: Prisma.MaintenancePlanTemplateUncheckedUpdateInput,
  follow?: { before: SharedPatch; patch: SharedPatch }
) {
  return fastify.prisma.$transaction(async (tx) => {
    const updated = await tx.maintenancePlanTemplate.update({
      where: { id },
      data,
      include: TEMPLATE_INCLUDE,
    });
    if (follow) await propagateToFollowers(fastify, tx, id, follow.before, follow.patch);
    return updated;
  });
}

/** Deletes the template; the plans made from it stay, detached. */
export async function deleteTemplate(fastify: FastifyInstance, id: string): Promise<void> {
  await fastify.prisma.$transaction(async (tx) => {
    await tx.maintenancePlan.updateMany({
      where: { sourceTemplateId: id },
      data: { sourceTemplateId: null },
    });
    await tx.maintenancePlanTemplate.delete({ where: { id } });
  });
}
