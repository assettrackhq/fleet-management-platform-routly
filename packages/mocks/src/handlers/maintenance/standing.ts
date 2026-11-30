import { ago, DAY_MS } from './data';
import { vehicleOf } from './fleet';
import type { DemoPlan, Status } from './types';

/**
 * Where a demo plan stands, in the shape the API answers with.
 *
 * The arithmetic mirrors the backend's `standingOf`, deliberately simplified:
 * one fixed reading per vehicle and the default lead of a tenth. A plan with
 * no counter origin counts from the current reading, as the backend does once
 * it takes the snapshot, and the calendar counts from creation when nothing
 * has been serviced.
 */

interface Leg {
  basis: 'DISTANCE' | 'ENGINE_HOURS' | 'TIME';
  status: Status;
  remaining: number;
  dueAt: number | string;
  progress: number;
  hasReading: boolean;
  readingBehindOrigin: boolean;
}

/** A tenth of the interval, the same default the backend applies. */
function statusOf(remaining: number, interval: number): Status {
  if (remaining <= 0) return 'OVERDUE';
  return remaining <= interval * 0.1 ? 'DUE_SOON' : 'OK';
}

export const RANK: Record<Status, number> = { OK: 0, DUE_SOON: 1, OVERDUE: 2 };

function legsOf(plan: DemoPlan): Leg[] {
  const legs: Leg[] = [];

  if (plan.intervalKm) {
    const dueAt = (plan.lastServiceKm ?? plan.odometerKm) + plan.intervalKm;
    const remaining = dueAt - plan.odometerKm;
    legs.push({
      basis: 'DISTANCE',
      status: statusOf(remaining, plan.intervalKm),
      remaining,
      dueAt,
      progress: Math.max(0, (plan.intervalKm - remaining) / plan.intervalKm),
      hasReading: true,
      readingBehindOrigin: remaining > plan.intervalKm,
    });
  }

  if (plan.intervalHours) {
    const dueAt = (plan.lastServiceHours ?? plan.engineHours) + plan.intervalHours;
    const remaining = dueAt - plan.engineHours;
    legs.push({
      basis: 'ENGINE_HOURS',
      status: statusOf(remaining, plan.intervalHours),
      remaining,
      dueAt,
      progress: Math.max(0, (plan.intervalHours - remaining) / plan.intervalHours),
      hasReading: true,
      readingBehindOrigin: remaining > plan.intervalHours,
    });
  }

  if (plan.intervalDays) {
    const from = new Date(plan.lastServiceAt ?? plan.createdAt).getTime();
    const dueAt = from + plan.intervalDays * DAY_MS;
    const remaining = (dueAt - Date.now()) / DAY_MS;
    legs.push({
      basis: 'TIME',
      status: statusOf(remaining, plan.intervalDays),
      remaining,
      dueAt: new Date(dueAt).toISOString(),
      progress: Math.max(0, (plan.intervalDays - remaining) / plan.intervalDays),
      hasReading: true,
      readingBehindOrigin: remaining > plan.intervalDays,
    });
  }

  return legs;
}

export function present(plan: DemoPlan) {
  const legs = legsOf(plan);
  const leading =
    legs.length === 0
      ? null
      : legs.reduce((worst, leg) => (RANK[leg.status] > RANK[worst.status] ? leg : worst));

  return {
    id: plan.id,
    vehicleId: plan.vehicleId,
    vehicle: vehicleOf(plan.vehicleId),
    name: plan.name,
    notes: plan.notes ?? null,
    intervalKm: plan.intervalKm,
    intervalHours: plan.intervalHours,
    intervalDays: plan.intervalDays,
    leadKm: plan.leadKm ?? null,
    leadHours: plan.leadHours ?? null,
    leadDays: plan.leadDays ?? null,
    lastServiceAt: plan.lastServiceAt,
    lastServiceKm: plan.lastServiceKm,
    lastServiceHours: plan.lastServiceHours,
    isEnabled: plan.isEnabled,
    sourceTemplateId: plan.sourceTemplateId ?? null,
    status: leading?.status ?? 'OK',
    legs,
    leading,
    odometerKm: plan.odometerKm,
    engineHours: plan.engineHours,
    createdAt: plan.createdAt,
    updatedAt: ago(1),
  };
}
