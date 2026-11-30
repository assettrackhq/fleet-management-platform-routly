import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { pickCriteria, resolveDrivingOptions } from '../../../services/driving/options.js';
import type { ScoreOptions } from '../../../services/driving/score.js';
import { resolveUserTimeZone } from '../../../services/driving/timezone.js';
import { listVehicleIds } from '../../../services/vehicles/lookup.js';
import { parsePeriod } from './period.js';
import type { DrivingFilters, DrivingQuery } from './schemas.js';

export interface DrivingContext {
  organizationId: string;
  vehicleIds: string[];
  timeZone: string;
  opts: ScoreOptions;
  criteria: string[];
  from: Date;
  toExclusive: Date;
  /** Effective period start after the `since` trim. */
  effectiveFrom: Date;
  filters: DrivingFilters;
}

/**
 * Resolve everything a driving endpoint needs: RBAC vehicle scope intersected
 * with the organisation's own vehicles (Activity rows carry no org, so an
 * explicit id list is never trusted on its own), the scoring settings with
 * schema defaults when the fleet has not switched the feature on, and the
 * criterion list (request filter, or every calculator with a scoring block).
 *
 * Returns null when the caller sees no vehicles: every endpoint answers with
 * its empty envelope rather than a 403, like the eco routes do.
 */
export async function loadContext(
  fastify: FastifyInstance,
  request: FastifyRequest,
  query: DrivingQuery
): Promise<DrivingContext | null> {
  const organizationId = requireOrganizationId(request);
  if (!organizationId) return null;

  const timeZone = await resolveUserTimeZone(fastify.prisma, request.userId);
  const { from, toExclusive } = parsePeriod(query.from, query.to, timeZone);

  const requested =
    query.vehicleIds && query.vehicleIds.length > 0
      ? query.vehicleIds
      : query.vehicleId
        ? [query.vehicleId]
        : null;
  // Activity has no organisationId to filter on, so the scope is the only thing
  // standing between an explicit id list and somebody else's rows: it keeps a
  // named vehicle only if it is this organisation's.
  const scope = await resolveVehicleScope(fastify, request, { vehicleIds: requested });
  if (scope.kind === 'none') return null;
  const vehicleIds =
    scope.kind === 'ids' ? scope.ids : await listVehicleIds(fastify, organizationId);
  if (vehicleIds.length === 0) return null;

  const { opts, since, defaultCriteria } = await resolveDrivingOptions(
    fastify.prisma,
    organizationId
  );
  const effectiveFrom = since && since > from ? since : from;
  const criteria = pickCriteria(query.criteria, defaultCriteria);

  return {
    organizationId,
    vehicleIds,
    timeZone,
    opts,
    criteria,
    from,
    toExclusive,
    effectiveFrom,
    filters: {
      from: effectiveFrom.toISOString(),
      to: new Date(toExclusive.getTime() - 1).toISOString(),
      ...(requested ? { vehicleIds: requested } : {}),
      ...(query.driverIds ? { driverIds: query.driverIds } : {}),
      criteria,
      ...(query.tiers ? { tiers: query.tiers } : {}),
      metric: opts.metric,
    },
  };
}

/** Nothing to read: no vehicles in scope, a period before `since`, or no criteria. */
export function isEmpty(ctx: DrivingContext): boolean {
  return ctx.effectiveFrom >= ctx.toExclusive || ctx.criteria.length === 0;
}

/** The filter echo when there is no context to build one from. */
export function fallbackFilters(
  query: DrivingQuery,
  metric: ScoreOptions['metric'] = 'distance'
): DrivingFilters {
  return {
    from: query.from,
    to: query.to,
    criteria: query.criteria ?? [],
    metric,
  };
}
