import type { MaintenancePlanView, PlanInput } from '@/lib/api';
import { toDateInputValue } from '@/lib/dates';
import type { PlanClockValues } from './PlanClocks';

/** An empty field means "this clock does not apply", not zero. */
export function numberOrNull(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === '') return null;
  const parsed = Number(trimmed);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function text(value: number | null | undefined): string {
  return value === null || value === undefined ? '' : String(value);
}

export const EMPTY_CLOCKS: PlanClockValues = {
  km: '',
  hours: '',
  days: '',
  leadKm: '',
  leadHours: '',
  leadDays: '',
  lastAt: '',
  lastKm: '',
  lastHours: '',
};

/** The form's clocks for a plan, or the empty set for a new one. */
export function clocksOf(plan: MaintenancePlanView | null): PlanClockValues {
  if (!plan) return EMPTY_CLOCKS;
  return {
    km: text(plan.intervalKm),
    hours: text(plan.intervalHours),
    days: text(plan.intervalDays),
    leadKm: text(plan.leadKm),
    leadHours: text(plan.leadHours),
    leadDays: text(plan.leadDays),
    lastAt: plan.lastServiceAt ? toDateInputValue(new Date(plan.lastServiceAt)) : '',
    lastKm: text(plan.lastServiceKm),
    lastHours: text(plan.lastServiceHours),
  };
}

type Origin = Pick<PlanInput, 'lastServiceAt' | 'lastServiceKm' | 'lastServiceHours'>;

/**
 * The origin keys a save may carry. A new plan sends what was typed. An
 * existing one sends only the fields the user changed, and none at all once
 * the journal owns the origin: any of the three keys on a plan with records
 * is a 409, even a null that changes nothing.
 */
export function originPatch(
  plan: MaintenancePlanView | null,
  clocks: PlanClockValues,
  originLocked: boolean
): Origin {
  const typed = {
    lastServiceAt:
      clocks.lastAt === '' ? null : new Date(`${clocks.lastAt}T12:00:00`).toISOString(),
    lastServiceKm: numberOrNull(clocks.lastKm),
    lastServiceHours: numberOrNull(clocks.lastHours),
  };
  if (!plan) return typed;
  if (originLocked) return {};
  const before = clocksOf(plan);
  return {
    ...(clocks.lastAt !== before.lastAt ? { lastServiceAt: typed.lastServiceAt } : {}),
    ...(clocks.lastKm !== before.lastKm ? { lastServiceKm: typed.lastServiceKm } : {}),
    ...(clocks.lastHours !== before.lastHours ? { lastServiceHours: typed.lastServiceHours } : {}),
  };
}
