import type { MaintenanceStatus } from '@prisma/client';
import type { DueLeg } from './due.js';

/**
 * What a reminder says.
 *
 * English, like the rest of what the backend writes into a notification — the
 * web and mobile clients translate their own UI, and a stored notification is
 * read by whoever opens it, which is not necessarily who it was written for.
 */

const HOUR = 3600;
const DAY_MS = 86_400_000;

/** Rounded the way a person would say it: no fleet cares about 417.3 km. */
function amount(leg: DueLeg): string {
  const size = Math.abs(leg.remaining);
  if (leg.basis === 'DISTANCE') return `${Math.round(size / 1000).toLocaleString('en-US')} km`;
  if (leg.basis === 'ENGINE_HOURS') return `${Math.round(size / HOUR)} engine hours`;
  const days = Math.max(1, Math.round(size / DAY_MS));
  return days === 1 ? '1 day' : `${days} days`;
}

export function reminderTitle(planName: string, vehicleName: string, status: MaintenanceStatus) {
  return status === 'OVERDUE'
    ? `${planName} overdue — ${vehicleName}`
    : `${planName} due soon — ${vehicleName}`;
}

export function reminderMessage(
  planName: string,
  vehicleName: string,
  status: MaintenanceStatus,
  leading: DueLeg | null
): string {
  if (!leading)
    return `${planName} is ${status === 'OVERDUE' ? 'overdue' : 'due'} on ${vehicleName}.`;
  return status === 'OVERDUE'
    ? `${vehicleName} passed its ${planName.toLowerCase()} ${amount(leading)} ago.`
    : `${vehicleName} is due for ${planName.toLowerCase()} in ${amount(leading)}.`;
}

/** Overdue work is a warning; a heads-up is not. Nothing here is critical. */
export function reminderSeverity(status: MaintenanceStatus) {
  return status === 'OVERDUE' ? ('WARNING' as const) : ('INFO' as const);
}

const UNIT: Record<DueLeg['basis'], { divisor: number; unit: string }> = {
  DISTANCE: { divisor: 1000, unit: 'km' },
  ENGINE_HOURS: { divisor: HOUR, unit: 'engine hours' },
  TIME: { divisor: DAY_MS, unit: 'days' },
};

/**
 * What a crossing carries as data — the alert row, its webhook and the inbox
 * row. A webhook consumer gets the plan and the leg that tripped it as fields,
 * not a sentence to parse; `amount` is the same phrase the message uses, so
 * `describeEvent` can say it without knowing what a leg is.
 */
export function reminderData(
  plan: { id: string; name: string },
  status: MaintenanceStatus,
  leading: DueLeg | null
) {
  const scale = leading ? UNIT[leading.basis] : null;
  return {
    planId: plan.id,
    planName: plan.name,
    status,
    leg: leading?.basis ?? null,
    /** In `unit`; negative is how far past due. */
    remaining: leading && scale ? Math.round((leading.remaining / scale.divisor) * 10) / 10 : null,
    unit: scale?.unit ?? null,
    amount: leading ? amount(leading) : null,
  };
}
