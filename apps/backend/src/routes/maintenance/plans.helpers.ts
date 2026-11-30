import type { MaintenancePlan } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { listPlans } from '../../services/maintenance/index.js';
import { notFound } from '../../utils/httpErrors.js';
import { presentPlan } from './present.js';
import type { planBody, planUpdateBody } from './schemas.js';

/** What the plan routes need and the handlers should not be carrying. */

type PlanInput = ReturnType<typeof planBody.parse>;
type PlanPatch = ReturnType<typeof planUpdateBody.parse>;

export const KM = 1000;
export const HOUR = 3600;

/** km and hours in, metres and seconds out — the boundary, in one place. */
export function toStorage(body: PlanInput | PlanPatch) {
  const scale = (value: number | null | undefined, factor: number) =>
    value === undefined ? undefined : value === null ? null : Math.round(value * factor);

  return {
    name: body.name,
    notes: body.notes,
    intervalMeters: scale(body.intervalKm, KM),
    intervalSeconds: scale(body.intervalHours, HOUR),
    intervalDays: body.intervalDays,
    leadMeters: scale(body.leadKm, KM),
    leadSeconds: scale(body.leadHours, HOUR),
    leadDays: body.leadDays,
    lastServiceAt: body.lastServiceAt,
    lastServiceMeters: scale(body.lastServiceKm, KM),
    lastServiceSeconds: scale(body.lastServiceHours, HOUR),
    isEnabled: body.isEnabled,
  };
}

/**
 * A written plan, read back with its standing.
 *
 * A create or an update answers with the same shape the list does — otherwise
 * the client holds a row that has a status everywhere except where it was just
 * edited, and has to refetch to find out.
 */
export async function reload(
  fastify: FastifyInstance,
  organizationId: string,
  planId: string,
  vehicleId: string
) {
  const rows = await listPlans(fastify, organizationId, { vehicleId, includeDisabled: true });
  const row = rows.find((candidate) => candidate.plan.id === planId);
  if (!row) notFound('Service plan not found');
  return presentPlan(row);
}

/**
 * The fields a write actually changed, before and after, for the audit row.
 * A log entry that says "plan updated" cannot answer who moved the interval.
 */
export function changedFields(
  before: MaintenancePlan,
  after: MaintenancePlan,
  keys: Array<keyof MaintenancePlan>
) {
  const json = (value: unknown) => (value instanceof Date ? value.toISOString() : value);
  const changes = { before: {} as Record<string, unknown>, after: {} as Record<string, unknown> };
  for (const key of new Set(keys)) {
    if (json(before[key]) === json(after[key])) continue;
    changes.before[key] = json(before[key]);
    changes.after[key] = json(after[key]);
  }
  return changes;
}
