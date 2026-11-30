import { plans, records } from './data';
import { vehicleOf } from './fleet';
import type { DemoRecord } from './types';

type PresentedRecord = DemoRecord & {
  vehicle: ReturnType<typeof vehicleOf>;
  notes: string | null;
  status: 'DETECTED' | 'COMPLETED';
  createdAt: string;
};

/** A row in the shape the API answers with. */
export function presentRecord(record: DemoRecord): PresentedRecord {
  return {
    ...record,
    vehicle: vehicleOf(record.vehicleId),
    notes: record.notes ?? null,
    status: record.status ?? 'COMPLETED',
    createdAt: record.performedAt,
  };
}

/**
 * The backend's journal rule in miniature: a plan's origin is its latest
 * record on the calendar, and its latest record with a reading on each
 * counter. An axis no record speaks to falls back to the origin the plan was
 * made with, so deleting the last record returns the plan to where it began.
 */
export function recomputeOrigin(planId: string | null | undefined) {
  const plan = plans.find((row) => row.id === planId);
  if (!plan) return;
  plan.origin ??= {
    at: plan.lastServiceAt,
    km: plan.lastServiceKm,
    hours: plan.lastServiceHours,
  };
  const journal = records
    .filter((row) => row.planId === plan.id)
    .sort((a, b) => b.performedAt.localeCompare(a.performedAt));
  plan.lastServiceAt = journal[0]?.performedAt ?? plan.origin.at;
  plan.lastServiceKm = journal.find((row) => row.odometerKm !== null)?.odometerKm ?? plan.origin.km;
  plan.lastServiceHours =
    journal.find((row) => row.engineHours !== null)?.engineHours ?? plan.origin.hours;
}
