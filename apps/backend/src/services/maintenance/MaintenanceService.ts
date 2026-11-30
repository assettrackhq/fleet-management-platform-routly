import type { MaintenancePlan, MaintenanceStatus, Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { getFuelPricingSettings } from '../settings.js';
import { type PlanStanding, standingOf } from './due.js';
import { recomputePlanOrigin } from './origin.js';
import { readingsFor } from './readings.js';

/**
 * Service plans, and where each one stands.
 *
 * The standing is computed rather than stored. A plan becomes due because a
 * truck drove, not because anything wrote a row — storing the status would mean
 * it is only as fresh as the last tick, and a screen would show yesterday's
 * answer.
 */

export interface PlanWithStanding {
  plan: MaintenancePlan & { Vehicle: { id: string; name: string; plateNumber: string } };
  standing: PlanStanding;
  odometerMeters: number;
  engineSeconds: number;
}

export interface ListOptions {
  vehicleId?: string;
  /** Only plans standing at one of these. Omitted means all of them. */
  statuses?: MaintenanceStatus[];
  /** Include plans somebody switched off. They never warn either way. */
  includeDisabled?: boolean;
}

const VEHICLE_SELECT = { id: true, name: true, plateNumber: true } as const;

export async function listPlans(
  fastify: FastifyInstance,
  organizationId: string,
  options: ListOptions = {}
): Promise<PlanWithStanding[]> {
  const where: Prisma.MaintenancePlanWhereInput = { organizationId };
  if (options.vehicleId) where.vehicleId = options.vehicleId;
  if (!options.includeDisabled) where.isEnabled = true;

  const plans = await fastify.prisma.maintenancePlan.findMany({
    where,
    include: { Vehicle: { select: VEHICLE_SELECT } },
    orderBy: { createdAt: 'asc' },
  });

  const readings = await readingsFor(fastify, [...new Set(plans.map((plan) => plan.vehicleId))]);
  const now = new Date();

  const withStanding = plans.map((plan) => {
    const reading = readings.get(plan.vehicleId) ?? {
      odometerMeters: 0,
      engineSeconds: 0,
      hasOdometer: false,
      hasEngineSeconds: false,
    };
    return {
      plan,
      standing: standingOf(plan, { ...reading, now }),
      odometerMeters: reading.odometerMeters,
      engineSeconds: reading.engineSeconds,
    };
  });

  const wanted = options.statuses;
  const filtered = wanted
    ? withStanding.filter((row) => wanted.includes(row.standing.status))
    : withStanding;

  // Worst first: the point of the screen is the row somebody has to act on,
  // and sorting by name puts it wherever the alphabet happens to leave it.
  const rank: Record<MaintenanceStatus, number> = { OVERDUE: 0, DUE_SOON: 1, OK: 2 };
  return filtered.sort((a, b) => {
    const byStatus = rank[a.standing.status] - rank[b.standing.status];
    if (byStatus !== 0) return byStatus;
    return (a.standing.leading?.remaining ?? 0) - (b.standing.leading?.remaining ?? 0);
  });
}

export interface CompletionInput {
  planId: string;
  performedAt: Date;
  /** Null takes the vehicle's current reading; a number is off the invoice. */
  odometerMeters: number | null;
  engineSeconds: number | null;
  cost: Prisma.Decimal | number | null;
  currency?: string;
  vendor?: string | null;
  notes?: string | null;
  createdById: string | null;
}

/**
 * Logs the work and rolls the plan forward.
 *
 * One transaction, because a record written without the plan moving means the
 * fleet is told to service it again tomorrow, and a plan moved without a record
 * loses the history a warranty claim needs. The plan moves the way any other
 * record moves it — through the journal — so a completion back-dated
 * behind a later service is history, not a step backwards for the origin.
 */
export async function completePlan(
  fastify: FastifyInstance,
  organizationId: string,
  input: CompletionInput
) {
  const plan = await fastify.prisma.maintenancePlan.findFirst({
    where: { id: input.planId, organizationId },
  });
  if (!plan) return null;

  const readings = await readingsFor(fastify, [plan.vehicleId]);
  const current = readings.get(plan.vehicleId);
  // A vehicle that has never reported has no reading to take, and zero is not
  // one: written as the origin it makes the first real report of 90,000 km
  // read 80,000 overdue. The record says it does not know, and the journal
  // keeps the counter origin it had — or none, for the first reading to fill.
  const odometerMeters =
    input.odometerMeters ?? (current?.hasOdometer ? current.odometerMeters : null);
  const engineSeconds =
    input.engineSeconds ?? (current?.hasEngineSeconds ? current.engineSeconds : null);
  // The organisation's currency, as a record POST defaults to — not a dollar
  // sign on a Polish invoice.
  const currency =
    input.currency ?? (await getFuelPricingSettings(fastify, organizationId)).currency;

  return fastify.prisma.$transaction(async (tx) => {
    const record = await tx.maintenanceRecord.create({
      data: {
        organizationId,
        vehicleId: plan.vehicleId,
        planId: plan.id,
        name: plan.name,
        performedAt: input.performedAt,
        odometerMeters,
        engineSeconds,
        cost: input.cost ?? null,
        currency,
        vendor: input.vendor ?? null,
        notes: input.notes ?? null,
        createdById: input.createdById,
      },
    });
    // Clears the reminder marker when the origin moved, which a current
    // completion always does: the next interval is a new warning.
    const updated = await recomputePlanOrigin(tx, plan.id);
    return { record, plan: updated ?? plan };
  });
}
