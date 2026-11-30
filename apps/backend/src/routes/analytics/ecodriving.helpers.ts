import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope } from '../../lib/rbac/index.js';
import type { EcoRollupFilter } from '../../services/eco/EcoRollupService.js';
import type { EcoQuery } from './ecodriving.schemas.js';

/**
 * Resolve the effective vehicle-id scope for an eco-driving request, folding
 * the single `vehicleId` and multi `vehicleIds` query params into the shared
 * RBAC vehicle-scope resolver. Returns `null` for unrestricted (all org
 * vehicles), a concrete id array when scoped, or `{ empty: true }` when the
 * caller has no accessible vehicles (caller returns an empty result).
 */
export async function resolveScope(
  fastify: FastifyInstance,
  request: FastifyRequest,
  query: EcoQuery
): Promise<{ vehicleIds: string[] | null } | { empty: true }> {
  const requested =
    query.vehicleIds && query.vehicleIds.length > 0
      ? query.vehicleIds
      : query.vehicleId
        ? [query.vehicleId]
        : null;

  const scope = await resolveVehicleScope(fastify, request, { vehicleIds: requested });
  if (scope.kind === 'none') return { empty: true };
  return { vehicleIds: scope.kind === 'all' ? null : scope.ids };
}

export function parseRange(query: EcoQuery): { from: Date; to: Date } | null {
  const from = new Date(query.from);
  const to = new Date(query.to);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime())) return null;
  return { from, to };
}

export function buildFilter(
  organizationId: string,
  range: { from: Date; to: Date },
  vehicleIds: string[] | null,
  driverIds?: string[]
): EcoRollupFilter {
  return { organizationId, from: range.from, to: range.to, vehicleIds, driverIds };
}
