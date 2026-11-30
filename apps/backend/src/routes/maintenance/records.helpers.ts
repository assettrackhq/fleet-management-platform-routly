import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { parseDateBound } from './schemas.journal.js';

/**
 * What the record routes need and the handlers should not be carrying.
 */

export interface RecordFilter {
  vehicleId?: string;
  planId?: string;
  vendor?: string;
  from?: string;
  to?: string;
}

/**
 * The journal scope: organisation always, the caller's vehicles intersected,
 * date bounds in UTC days (there is no organisation timezone column, and a
 * shared journal needs one deterministic reading of a bare date).
 */
export async function buildRecordWhere(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  filter: RecordFilter
): Promise<{ where: Prisma.MaintenanceRecordWhereInput } | { empty: true }> {
  const accessible = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  if (accessible !== null && accessible.length === 0) return { empty: true };
  if (filter.vehicleId && accessible !== null && !accessible.includes(filter.vehicleId)) {
    return { empty: true };
  }

  // Validated by the query schema; a bound that still does not parse is
  // dropped rather than handed to Prisma as Invalid Date.
  const from = filter.from ? (parseDateBound(filter.from, false) ?? undefined) : undefined;
  const to = filter.to ? (parseDateBound(filter.to, true) ?? undefined) : undefined;
  return {
    where: {
      organizationId,
      ...(filter.vehicleId ? { vehicleId: filter.vehicleId } : {}),
      ...(filter.planId ? { planId: filter.planId } : {}),
      ...(filter.vendor ? { vendor: { contains: filter.vendor, mode: 'insensitive' } } : {}),
      ...(from || to
        ? { performedAt: { ...(from ? { gte: from } : {}), ...(to ? { lte: to } : {}) } }
        : {}),
      ...(!filter.vehicleId && accessible !== null ? { vehicleId: { in: accessible } } : {}),
    },
  };
}

/** The fields of a record its plan's origin is computed from. */
export interface OriginFields {
  planId?: string | null;
  performedAt?: Date;
  odometerKm?: number | null;
  engineHours?: number | null;
}

/**
 * Whether a correction reaches a plan's origin: relinking (to, from or
 * between plans), or changing the date or a reading of a record that is
 * linked. Such a write is completing — or un-completing — the plan, which is a
 * manager's call (the /complete route's authority); editing the vendor or the
 * notes of the same row is not.
 */
export function movesOrigin(existing: { planId: string | null }, patch: OriginFields): boolean {
  const relinks = patch.planId !== undefined && patch.planId !== existing.planId;
  const readings =
    patch.performedAt !== undefined ||
    patch.odometerKm !== undefined ||
    patch.engineHours !== undefined;
  return relinks || (existing.planId !== null && readings);
}
