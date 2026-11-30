import type { ReportTemplate } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { isManagerOrAbove } from '../../plugins/tenant.js';

/** Resolve grants once for all templates returned by this request. */
export async function templateAccess(app: FastifyInstance, request: FastifyRequest) {
  const unrestricted = toVehicleIdFilter(await resolveVehicleScope(app, request)) === null;
  const manager = isManagerOrAbove(request);
  const userId = request.userId ?? request.user?.sub;
  return (row: Pick<ReportTemplate, 'createdById' | 'isDefault' | 'organizationId'>) => {
    const editable = !row.isDefault && row.organizationId !== null;
    const owner = !!userId && row.createdById === userId;
    const canEdit = editable && (owner || manager);
    return { canEdit, canChangeDelivery: canEdit && (owner || unrestricted) };
  };
}

export type TemplateAccess = Awaited<ReturnType<typeof templateAccess>>;
