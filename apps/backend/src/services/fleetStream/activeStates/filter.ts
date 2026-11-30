import type { PrismaClient } from '@prisma/client';
import { getLatestEventByVehicle } from '../latestEvents.js';
import { isPointHeld } from './assemble.js';
import { inIdBatches } from './load.js';
import type { LiveStatus, StateDisplay, StatusMatch } from './types.js';

/** A POINT type that holds after its event, as `state=` filters by it. */
interface HeldPoint {
  slug: string;
  holdMinutes: number;
}

/**
 * `state=` slugs resolved to what the fleet reads filter by: the derived
 * statuses some of them name, the open-interval types and the held POINT
 * types the rest name. A vehicle holding any one of them matches.
 */
export interface ResolvedStateFilter {
  statuses: LiveStatus[];
  types: string[];
  held: HeldPoint[];
}

type ResolvedSlug =
  | { kind: 'status'; status: LiveStatus }
  | { kind: 'openTypes'; types: string[] }
  | { kind: 'held'; point: HeldPoint };

function resolveSlug(
  state: string,
  displays: Map<string, StateDisplay>,
  badRequest: (message: string) => never
): ResolvedSlug {
  switch (state) {
    case 'moving':
      return { kind: 'status', status: 'moving' };
    case 'idling':
      return { kind: 'status', status: 'idle' };
    case 'parked':
      return { kind: 'status', status: 'parked' };
    case 'offline':
      return { kind: 'status', status: 'offline' };
    case 'in-geofence':
      return { kind: 'openTypes', types: ['geofence-visit'] };
    default: {
      const known = displays.get(state);
      if (known?.stateMode === 'STATEFUL') return { kind: 'openTypes', types: [state] };
      // A POINT type the board holds after its event, which the legend and
      // the filter list beside the stateful ones.
      if (known?.stateMode === 'POINT' && known.display.holdMinutes > 0) {
        return { kind: 'held', point: { slug: state, holdMinutes: known.display.holdMinutes } };
      }
      return badRequest(
        `Unknown state '${state}': a system state (moving, idling, parked, offline, in-geofence), a configured stateful event slug or a POINT event slug with a hold time.`
      );
    }
  }
}

/**
 * `?state=` for the list, summary and live endpoints. Unknown slugs are
 * refused — silently returning the whole fleet for a typo would be the worse
 * answer. Throws an HTTP 400 through the caller's `badRequest`.
 */
export function resolveStateFilter(
  states: readonly string[],
  displays: Map<string, StateDisplay>,
  badRequest: (message: string) => never
): ResolvedStateFilter {
  const statuses = new Set<LiveStatus>();
  const types = new Set<string>();
  const held = new Map<string, HeldPoint>();
  for (const state of states) {
    const resolved = resolveSlug(state, displays, badRequest);
    if (resolved.kind === 'status') statuses.add(resolved.status);
    else if (resolved.kind === 'held') held.set(resolved.point.slug, resolved.point);
    else for (const type of resolved.types) types.add(type);
  }
  return { statuses: [...statuses], types: [...types], held: [...held.values()] };
}

/** Whether a vehicle in `status` passes the match. */
export function matchesStatus(match: StatusMatch, status: LiveStatus, vehicleId: string): boolean {
  return match.statuses.has(status) || (match.orIds?.has(vehicleId) ?? false);
}

/**
 * Whether a vehicle holds one of the configured states the filter names: an
 * open interval of a listed type, or a listed POINT type still held by its
 * last event. The live board answers this per row; the list and summary
 * through `holderIds`.
 */
export function holdsConfigured(
  filter: Pick<ResolvedStateFilter, 'types' | 'held'>,
  open: Array<{ type: string }>,
  lastEvent: { type: string; timestamp: string } | null | undefined,
  now: number
): boolean {
  return (
    open.some((entry) => filter.types.includes(entry.type)) ||
    filter.held.some((point) => isPointHeld(point.slug, point.holdMinutes, lastEvent, now))
  );
}

const hasConfigured = (filter: Pick<ResolvedStateFilter, 'types' | 'held'>) =>
  filter.types.length > 0 || filter.held.length > 0;

/**
 * The ids among `where` holding one of the configured states. The candidates
 * already match `where` — grants included — so their subset cannot widen
 * anything.
 */
async function holderIds(
  prisma: PrismaClient,
  where: Record<string, unknown>,
  filter: Pick<ResolvedStateFilter, 'types' | 'held'>
): Promise<Set<string>> {
  const candidates = (await prisma.vehicle.findMany({ where, select: { id: true } })).map(
    (candidate) => candidate.id
  );
  const matched = new Set<string>();
  if (filter.types.length > 0) {
    await inIdBatches(candidates, async (batch) => {
      const open = await prisma.activity.findMany({
        where: { vehicleId: { in: batch }, type: { in: filter.types }, end: null },
        select: { vehicleId: true },
      });
      for (const row of open) matched.add(row.vehicleId);
    });
  }
  if (filter.held.length > 0) {
    const now = Date.now();
    const lastEvents = await getLatestEventByVehicle(prisma, candidates);
    for (const [vehicleId, event] of lastEvents) {
      if (holdsConfigured({ types: [], held: filter.held }, [], event, now)) matched.add(vehicleId);
    }
  }
  return matched;
}

/** Narrow a vehicle `where` to the ids holding an open interval of one of the types. */
export async function narrowWhereToOpenStates(
  prisma: PrismaClient,
  where: Record<string, unknown>,
  types: string[]
): Promise<Record<string, unknown>> {
  return narrowWhere(prisma, where, { types, held: [] });
}

async function narrowWhere(
  prisma: PrismaClient,
  where: Record<string, unknown>,
  filter: Pick<ResolvedStateFilter, 'types' | 'held'>
): Promise<Record<string, unknown>> {
  return { ...where, id: { in: [...(await holderIds(prisma, where, filter))] } };
}

/**
 * A resolved `state=` applied to a fleet read that derives status after the
 * database: what narrows the `where`, and what the status pass keeps.
 *
 * Configured states alone narrow the `where`; statuses alone become the
 * match; both at once become one match, a listed status or a held state. An
 * explicit `status` must hold as well: a vehicle in it passes when the list
 * names that status, and otherwise only when it holds a listed state.
 */
export async function scopeToStates(
  prisma: PrismaClient,
  where: Record<string, unknown>,
  filter: ResolvedStateFilter,
  status?: LiveStatus
): Promise<{ where: Record<string, unknown>; match: StatusMatch | undefined }> {
  const { statuses } = filter;
  if (status !== undefined) {
    const match = { statuses: new Set([status]) };
    if (statuses.includes(status)) return { where, match };
    if (!hasConfigured(filter)) return { where: { ...where, id: { in: [] } }, match };
    return { where: await narrowWhere(prisma, where, filter), match };
  }
  if (!hasConfigured(filter)) return { where, match: { statuses: new Set(statuses) } };
  if (statuses.length === 0) {
    return { where: await narrowWhere(prisma, where, filter), match: undefined };
  }
  return {
    where,
    match: { statuses: new Set(statuses), orIds: await holderIds(prisma, where, filter) },
  };
}
