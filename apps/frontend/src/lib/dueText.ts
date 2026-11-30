import type { TFunction } from 'i18next';
import type { MaintenanceLeg, MaintenanceStatus } from '@/lib/api';
import { formatNumber } from '@/lib/locale';

/** Severity, not kind: a plan is fine, close, or past. */
export const PLAN_STATUS_TONE: Record<MaintenanceStatus, string> = {
  OK: 'text-muted-foreground',
  DUE_SOON: 'bg-warning/12 text-warning',
  OVERDUE: 'bg-error/12 text-error',
};

/**
 * "In 1,400 km", "12 days ago" — the one line a row is read for.
 *
 * The leg carries kilometres, engine hours or days, which is why the unit comes
 * from `basis` rather than from the number. Rounded the way a person would say
 * it: nobody schedules a garage around 1,437.2 km.
 */
export function dueText(leg: MaintenanceLeg | null, t: TFunction): string {
  if (!leg) return t('maintenance.noInterval');

  const size = Math.abs(leg.remaining);
  // Days carry `count`, because Russian declines them; the two counters carry a
  // formatted string, so 15000 reads as 15,000 rather than as a part number.
  const amount =
    leg.basis === 'DISTANCE'
      ? t('maintenance.unitKm', { amount: formatNumber(Math.round(size)) })
      : leg.basis === 'ENGINE_HOURS'
        ? t('maintenance.unitHours', { amount: formatNumber(Math.round(size)) })
        : t('maintenance.unitDays', { count: Math.max(1, Math.round(size)) });

  return leg.remaining <= 0
    ? t('maintenance.overdueBy', { amount })
    : t('maintenance.dueIn', { amount });
}
