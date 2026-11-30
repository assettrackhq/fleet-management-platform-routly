import type { Prisma, Severity } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import type { ActivityFilter, MetricCondition } from './filter.js';

/** What the list and summary routes narrow by: the filter plus the vehicle and group it names. */
export type ActivityScopeFilter = Omit<ActivityFilter, 'severity'> & {
  severity?: Severity;
  vehicleId?: string;
  groupId?: string;
};

/**
 * One comparison, in the shape Prisma's JSON filter takes.
 *
 * note: no index serves these, including the geofence filter below. Prisma's
 * `path` + `equals` compiles to `#>`, an extraction, and the GIN index this
 * table once carried was `jsonb_path_ops`, which answers containment — `@>` —
 * and nothing else. So the index never served this query even while it existed,
 * and it is not coming back; see the note on `Activity` in schema.prisma.
 *
 * That is the right trade while every query here is bounded by an organisation,
 * a vehicle set and a time window. A fleet asking for a year of trips over 50 km
 * would want a generated column with a btree on it — which is also what would
 * make a range fast, where no JSONB index ever could.
 */
function comparison({ op, value }: MetricCondition) {
  switch (op) {
    case 'gt':
      return { gt: value };
    case 'gte':
      return { gte: value };
    case 'lt':
      return { lt: value };
    case 'lte':
      return { lte: value };
    case 'eq':
      return { equals: value };
  }
}
/**
 * The `where` every activity query shares.
 *
 * Overlap rather than containment: an activity that began before the window and
 * ended inside it is in the window. Containment is the tempting default and it
 * silently drops exactly the long trip a day view exists to show.
 */
export async function buildWhere(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  query: ActivityScopeFilter
): Promise<Prisma.ActivityWhereInput> {
  const where: Prisma.ActivityWhereInput = {
    Vehicle: { organizationId },
    ...(query.driverId && { driverId: query.driverId }),
    ...(query.types?.length && { type: { in: query.types } }),
    ...(query.severity && { severity: query.severity }),
    ...(query.active !== undefined && { end: query.active ? null : { not: null } }),
  };

  // Every comparison is its own clause. `metrics` can appear once in a `where`
  // object, so two conditions written side by side would leave only the second
  // — the first would vanish and the query would quietly answer a different
  // question. The geofence filter joins them for the same reason.
  const payload: Prisma.ActivityWhereInput[] = [];

  if (query.geofenceId) {
    payload.push({ metrics: { path: ['geofenceId'], equals: query.geofenceId } });
  }

  for (const condition of query.metric ?? []) {
    payload.push({
      metrics: { path: [condition.name], ...comparison(condition) },
    });
  }

  if (payload.length > 0) where.AND = payload;

  // `active` already decided what `end` says; a window on top of that would
  // contradict it, since an open interval has no end to compare.
  if (query.to) where.begin = { lte: query.to };
  if (query.from && query.active === undefined) {
    where.OR = [{ end: null }, { end: { gte: query.from } }];
  } else if (query.from && query.active === false) {
    where.end = { not: null, gte: query.from };
  }

  const vehicleIds = await scopedVehicleIds(fastify, request, query);
  if (vehicleIds !== null) where.vehicleId = { in: vehicleIds };

  return where;
}

/**
 * The vehicles a list may answer for: the caller's grant, the named vehicle
 * and the named group's subtree, intersected. Null when nothing narrows it,
 * so the organisation filter alone applies.
 */
export async function scopedVehicleIds(
  fastify: FastifyInstance,
  request: FastifyRequest,
  scope: { vehicleId?: string; vehicleIds?: string[]; groupId?: string }
): Promise<string[] | null> {
  const { vehicleId, vehicleIds, groupId } = scope;
  // `vehicleId` and `vehicleIds` are two narrowings: a vehicle named by one and
  // absent from the other is in neither, not in both.
  if (vehicleId && vehicleIds?.length && !vehicleIds.includes(vehicleId)) return [];
  const resolved = await resolveVehicleScope(fastify, request, {
    vehicleIds: vehicleId ? [vehicleId] : vehicleIds,
    groupIds: groupId ? [groupId] : null,
  });
  return toVehicleIdFilter(resolved);
}
