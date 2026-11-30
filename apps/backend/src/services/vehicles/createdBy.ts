import type { FastifyInstance } from 'fastify';
import { AuditAction } from '../../lib/logger/audit.js';

/**
 * Who created the vehicle, read off its creation audit record: the row keeps
 * no author of its own. The name comes from the user record, as the timeline
 * reads it, because `actorEmail` is redacted on write. Null for a vehicle
 * older than the audit table, created by a seed, or by someone since removed.
 */
export async function vehicleCreatedBy(
  fastify: FastifyInstance,
  organizationId: string,
  vehicleId: string
): Promise<string | null> {
  const created = await fastify.prisma.auditLog.findFirst({
    where: {
      organizationId,
      targetType: 'vehicle',
      targetId: vehicleId,
      action: AuditAction.VEHICLE_CREATED,
    },
    select: { actorId: true },
  });
  if (!created?.actorId) return null;
  const user = await fastify.prisma.user.findFirst({
    where: { id: created.actorId, organizationId },
    select: { name: true },
  });
  return user?.name ?? null;
}
