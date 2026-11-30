import type { MaintenanceStatus } from '@prisma/client';
import type { FastifyInstance } from 'fastify';

/** Stamp every plan that crossed with its status and the run's time. */
export async function markNotified(
  fastify: FastifyInstance,
  crossed: Array<{ plan: { id: string }; standing: { status: MaintenanceStatus } }>,
  now: Date
): Promise<void> {
  // A plan's mark is its status and the run's time, so one statement per
  // status (a handful) covers every plan that crossed.
  const idsByStatus = new Map<MaintenanceStatus, string[]>();
  for (const { plan, standing } of crossed) {
    idsByStatus.set(standing.status, [...(idsByStatus.get(standing.status) ?? []), plan.id]);
  }
  await fastify.prisma.$transaction(
    [...idsByStatus].map(([status, ids]) =>
      fastify.prisma.maintenancePlan.updateMany({
        where: { id: { in: ids } },
        data: { lastNotifiedAt: now, lastNotifiedStatus: status },
      })
    )
  );
}
