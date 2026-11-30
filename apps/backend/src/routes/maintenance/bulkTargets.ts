import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { listPlans, readingsFor } from '../../services/maintenance/index.js';
import { vehiclesWithClass } from '../../services/maintenance/planStore.js';
import { presentPlan } from './present.js';

export interface BulkOutcome {
  vehicleId: string;
  reason: string;
}

export const ALREADY_PLANNED = 'Already has a plan from this template';

interface VehicleCheck {
  /** The plan counts engine hours, which a trailer cannot. */
  usesEngineHours: boolean;
  /** Vehicles to leave alone, answered as `skipped` after the scope check. */
  alreadyPlanned?: ReadonlySet<string>;
}

type Rejection = { kind: 'failed' | 'skipped'; reason: string };

/**
 * What the two "apply to many vehicles" routes need before creating anything:
 * the vehicles' readings and a per-vehicle verdict, so each route answers for
 * a missing, out-of-scope or trailer vehicle the same way.
 */
export async function resolveBulkTargets(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  vehicleIds: string[]
) {
  const vehicles = await vehiclesWithClass(fastify, organizationId, vehicleIds);
  const byId = new Map(vehicles.map((v) => [v.id, v]));
  const accessible = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
  const readings = await readingsFor(
    fastify,
    vehicles.map((v) => v.id)
  );

  function reject(vehicleId: string, check: VehicleCheck): Rejection | null {
    const vehicle = byId.get(vehicleId);
    if (!vehicle) return { kind: 'failed', reason: 'Vehicle not found in this organisation' };
    if (accessible !== null && !accessible.includes(vehicleId)) {
      return { kind: 'failed', reason: 'Outside your access scope' };
    }
    if (check.alreadyPlanned?.has(vehicleId)) {
      return { kind: 'skipped', reason: ALREADY_PLANNED };
    }
    // A trailer has no engine to count hours on.
    if (check.usesEngineHours && vehicle.assetClass === 'UNPOWERED') {
      return { kind: 'failed', reason: 'Trailers have no engine-hours axis' };
    }
    return null;
  }

  return { readings, reject };
}

export function auditPlanCreated(
  fastify: FastifyInstance,
  request: FastifyRequest,
  organizationId: string,
  plan: { id: string; name: string }
): void {
  auditLog(fastify, {
    action: AuditAction.MAINTENANCE_PLAN_CREATED,
    actor: { ...buildAuditActor(request), organizationId },
    target: { type: 'maintenance-plan', id: plan.id, name: plan.name },
    result: 'success',
  });
}

/** The created plans as the list shows them, in creation order. */
export async function presentCreated(
  fastify: FastifyInstance,
  organizationId: string,
  createdIds: string[]
) {
  const rows = await listPlans(fastify, organizationId, { includeDisabled: true });
  const presented = new Map(rows.map((row) => [row.plan.id, presentPlan(row)]));
  return createdIds
    .map((id) => presented.get(id))
    .filter((row): row is NonNullable<typeof row> => row !== undefined);
}
