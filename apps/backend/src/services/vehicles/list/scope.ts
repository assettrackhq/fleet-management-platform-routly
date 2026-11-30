import type { FastifyInstance, FastifyRequest } from 'fastify';
import { badRequest } from '../../../utils/httpErrors.js';
import {
  loadStateDisplays,
  resolveStateFilter,
  type StatusMatch,
  scopeToStates,
} from '../../fleetStream/activeStates/index.js';
import { buildVehicleWhere, type VehicleListFilters } from './filters.js';

type VehicleStatus = 'moving' | 'parked' | 'idle' | 'offline';

interface ListScopeQuery extends VehicleListFilters {
  status?: VehicleStatus;
  state?: string[];
}

/**
 * The set one fleet list request covers: the `where`, the live status it
 * narrows to, and the caller's grant-limited ids. Shared by the list and by
 * the neighbours route, so previous/next walks exactly the rows the list shows.
 *
 * `state=` narrows the same way everywhere: system statuses become the
 * status match, configured states the ids holding an open interval, and a
 * vehicle matching any listed state stays (see `scopeToStates`). A `status=`
 * beside it must agree with every status the list names, or the request
 * contradicts itself.
 */
export async function resolveListScope(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  query: ListScopeQuery
): Promise<{
  where: Record<string, unknown>;
  /** What the derived-status pass keeps; undefined keeps every status. */
  statusMatch: StatusMatch | undefined;
  accessibleIds: string[] | null;
}> {
  const { search, groupId, driverId, isActive, status, state } = query;
  const { where: baseWhere, accessibleIds } = await buildVehicleWhere(
    fastify,
    request,
    organizationId,
    { search, groupId, driverId, isActive }
  );

  if (state === undefined) {
    return {
      where: baseWhere,
      statusMatch: status === undefined ? undefined : { statuses: new Set([status]) },
      accessibleIds,
    };
  }
  const displays = await loadStateDisplays(fastify.prisma, organizationId);
  const resolved = resolveStateFilter(state, displays, badRequest);
  const other = resolved.statuses.find((listed) => listed !== status);
  if (status !== undefined && other !== undefined) {
    badRequest(`state '${state.join(',')}' contradicts status '${status}': send one filter.`);
  }
  const { where, match } = await scopeToStates(fastify.prisma, baseWhere, resolved, status);
  return { where, statusMatch: match, accessibleIds };
}
