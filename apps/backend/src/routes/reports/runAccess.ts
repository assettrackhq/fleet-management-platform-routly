import type { ReportRun } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';

/** Resolve grants once per request, including a page containing multiple runs. */
export async function runResultAccess(app: FastifyInstance, request: FastifyRequest) {
  const unrestricted = toVehicleIdFilter(await resolveVehicleScope(app, request)) === null;
  const userId = request.userId;
  return (
    run: Pick<ReportRun, 'trigger' | 'requestedById'>,
    templateOwnerId: string | null | undefined
  ): boolean =>
    unrestricted ||
    (!!userId &&
      (run.requestedById === userId || (run.trigger === 'SCHEDULE' && templateOwnerId === userId)));
}
