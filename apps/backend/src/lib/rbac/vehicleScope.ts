import type { Prisma } from '@prisma/client';
import {
  type AccessDb,
  type AccessSubject,
  expandGroupDescendants,
  getAccessibleVehicleIds,
} from './accessControl.js';

/**
 * The one place a request's vehicle set is computed.
 *
 * Every list, report, export and stream answers for "the vehicles this caller
 * may see, narrowed by what they asked for". That is an intersection, and an
 * intersection written out by hand at each endpoint is a chance to get it wrong
 * where the cost of being wrong is another tenant's data. So the grant, the
 * organisation, the named vehicles, the named groups (with their subtrees) and
 * the named driver all meet here, and endpoints read the answer.
 *
 * The answer is a discriminated union with three distinct cases, so nobody can
 * confuse "no restriction" with "no accessible vehicles":
 *
 * - `{ kind: 'all' }`  — nothing narrows the organisation's vehicles: apply NO
 *   vehicle filter beyond the tenant's own. Only an unrestricted caller who
 *   named nothing gets this; a USER never does (one holding no grants is `none`).
 * - `{ kind: 'ids', ids }` — exactly this NON-EMPTY set: filter to it.
 * - `{ kind: 'none' }` — the result MUST be empty. Answer an empty response
 *   without running the query.
 */
export type VehicleScope = { kind: 'all' } | { kind: 'ids'; ids: string[] } | { kind: 'none' };

/** What a request asked to narrow to. Anything absent or empty narrows nothing. */
export interface ScopeRequest {
  vehicleIds?: readonly string[] | null;
  /** Each group stands for its whole subtree: picking a region brings its depots. */
  groupIds?: readonly string[] | null;
  /** Who is driving: the open assignment. */
  driverId?: string | null;
}

/** The vehicles a driver is driving now: those with an open assignment to them. */
function drivenBy(driverId: string): Prisma.VehicleWhereInput {
  return { driverAssignments: { some: { driverId, endedAt: null } } };
}

/**
 * Intersect id sets. `null` stands for "no restriction" and drops out; with
 * nothing but `null` the answer is `all`, and an empty intersection is `none`.
 * Pure, so every rule is testable without a database.
 */
export function intersectScopes(sets: ReadonlyArray<readonly string[] | null>): VehicleScope {
  const narrowing = sets.filter((set): set is readonly string[] => set !== null);
  const [first, ...rest] = narrowing;
  if (!first) return { kind: 'all' };
  const members = rest.map((set) => new Set(set));
  const ids = [...new Set(first)].filter((id) => members.every((set) => set.has(id)));
  return ids.length === 0 ? { kind: 'none' } : { kind: 'ids', ids };
}

async function vehiclesWhere(
  fastify: AccessDb,
  organizationId: string | undefined,
  where: Prisma.VehicleWhereInput
): Promise<string[]> {
  const rows = await fastify.prisma.vehicle.findMany({
    where: organizationId ? { ...where, organizationId } : where,
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

/**
 * What a request named, inside one organisation, with no grant applied: for
 * callers whose grant was already intersected upstream (a report's stored
 * config). Same rules as `resolveVehicleScope` for the named parts.
 */
export async function resolveNamedScope(
  fastify: AccessDb,
  organizationId: string | undefined,
  want: ScopeRequest
): Promise<VehicleScope> {
  const vehicleIds = want.vehicleIds?.length ? [...want.vehicleIds] : null;
  const groupIds = want.groupIds?.length ? [...want.groupIds] : null;
  return intersectScopes([
    vehicleIds ? await vehiclesWhere(fastify, organizationId, { id: { in: vehicleIds } }) : null,
    groupIds
      ? await vehiclesWhere(fastify, organizationId, {
          groupId: {
            in: organizationId
              ? await expandGroupDescendants(fastify, organizationId, groupIds)
              : groupIds,
          },
        })
      : null,
    want.driverId ? await vehiclesWhere(fastify, organizationId, drivenBy(want.driverId)) : null,
  ]);
}

/**
 * Resolve the effective vehicle scope for a request.
 *
 * - The caller's grant narrows first (`getAccessibleVehicleIds`).
 * - Named vehicles are kept only if they belong to the caller's organisation, so
 *   another tenant's id intersects to nothing instead of travelling on to a
 *   query that filters by id alone (the telemetry store does).
 * - Named groups expand to their subtrees, then to the vehicles in them.
 * - A named driver narrows to the vehicles that driver is driving.
 *
 * Every narrowing intersects: naming a vehicle, a group or a driver can only
 * ever reduce what the grant allows.
 */
export async function resolveVehicleScope(
  fastify: AccessDb,
  request: AccessSubject,
  want: ScopeRequest = {}
): Promise<VehicleScope> {
  const accessible = await getAccessibleVehicleIds(fastify, request);
  // A grant of nothing decides the answer before anything else is read.
  if (accessible !== null && accessible.length === 0) return { kind: 'none' };

  const named = await resolveNamedScope(fastify, request.organizationId, want);
  if (accessible === null) return named;
  if (named.kind === 'all') return intersectScopes([accessible]);
  return named.kind === 'none' ? named : intersectScopes([accessible, named.ids]);
}

/** The Prisma filter for a scope, on `id` or on the column that holds a vehicle id. */
export function toPrismaWhere(scope: VehicleScope, field = 'id'): Record<string, unknown> {
  if (scope.kind === 'all') return {};
  // `none` still filters, to an empty set: a caller that forgets to short-circuit
  // gets no rows instead of every row.
  return { [field]: { in: scope.kind === 'ids' ? scope.ids : [] } };
}

/**
 * The ids a telemetry or ClickHouse query takes: `null` for "no vehicle filter",
 * the set otherwise. `none` is `[]`, which such a query must not be run with —
 * answer empty on `scope.kind === 'none'` first.
 */
export function toVehicleIdFilter(scope: VehicleScope): string[] | null {
  if (scope.kind === 'all') return null;
  return scope.kind === 'ids' ? scope.ids : [];
}

/** Membership in a scope, in constant time per id. For the places that iterate. */
export function scopeMatcher(scope: VehicleScope): (id: string) => boolean {
  if (scope.kind === 'all') return () => true;
  if (scope.kind === 'none') return () => false;
  const members = new Set(scope.ids);
  return (id) => members.has(id);
}
