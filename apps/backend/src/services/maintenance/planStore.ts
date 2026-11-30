import type { MaintenancePlan, Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { lockPlan, recomputePlanOrigin } from './origin.js';

export async function vehicleIdsOfGroup(
  fastify: FastifyInstance,
  organizationId: string,
  groupId: string
): Promise<string[]> {
  const grouped = await fastify.prisma.vehicle.findMany({
    where: { organizationId, groupId },
    select: { id: true },
  });
  return grouped.map((vehicle) => vehicle.id);
}

export function vehiclesWithClass(
  fastify: FastifyInstance,
  organizationId: string,
  vehicleIds: string[]
) {
  return fastify.prisma.vehicle.findMany({
    where: { id: { in: vehicleIds }, organizationId },
    select: { id: true, assetClass: true },
  });
}

export function findPlan(fastify: FastifyInstance, organizationId: string, id: string) {
  return fastify.prisma.maintenancePlan.findFirst({ where: { id, organizationId } });
}

export function createPlan(
  fastify: FastifyInstance,
  data: Prisma.MaintenancePlanUncheckedCreateInput
) {
  return fastify.prisma.maintenancePlan.create({ data });
}

export async function deletePlan(fastify: FastifyInstance, id: string): Promise<void> {
  await fastify.prisma.maintenancePlan.delete({ where: { id } });
}

/**
 * Writes a plan behind its row lock. `decide` sees whether the journal has
 * records, counted inside the lock so a record logged in between cannot slip
 * past it, and returns the data to write — or throws to refuse the write.
 */
export function updatePlanBehindLock(
  fastify: FastifyInstance,
  id: string,
  decide: (hasJournal: boolean) => Partial<MaintenancePlan>
) {
  return fastify.prisma.$transaction(async (tx) => {
    await lockPlan(tx, id);
    const hasJournal = (await tx.maintenanceRecord.count({ where: { planId: id } })) > 0;
    const data = decide(hasJournal);
    const written = await tx.maintenancePlan.update({ where: { id }, data });
    return { updated: (await recomputePlanOrigin(tx, id)) ?? written, data };
  });
}

/** Which of these vehicles already carry a plan made from the template. */
export async function vehiclesFollowingTemplate(
  fastify: FastifyInstance,
  templateId: string,
  vehicleIds: string[]
): Promise<Set<string>> {
  const following = await fastify.prisma.maintenancePlan.findMany({
    where: { sourceTemplateId: templateId, vehicleId: { in: vehicleIds } },
    select: { vehicleId: true },
  });
  return new Set(following.map((plan) => plan.vehicleId));
}
