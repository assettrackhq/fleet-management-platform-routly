import type { TFunction } from 'i18next';
import type { VehicleTab } from '@/components/vehicle/tabs';
import type { MaintenancePlanView } from '@/lib/api';
import { dueText } from '@/lib/dueText';
import { shortAge } from '../header/statusSince';

export interface AttentionItem {
  key: string;
  tone: 'error' | 'warning';
  text: string;
  /** Where the detail is. */
  tab: VehicleTab;
}

export interface AttentionInput {
  now: number;
  lastSeen: string | null | undefined;
  /** This vehicle's maintenance plans, any status. */
  plans: MaintenancePlanView[];
  /** Alerts for this vehicle nobody has acknowledged yet. */
  unreadAlerts: number;
  /** Fuel drains in the page's period; null where the vehicle has no fuel to drain. */
  drains: number | null;
}

/** Silence past this is a tracker that stopped, not a vehicle that is parked. */
const SILENT_AFTER_MS = 60 * 60 * 1000;

/** Two plans by name; the rest are counted, so a neglected fleet does not fill the strip. */
const NAMED_PLANS = 2;

/**
 * What needs someone's attention on this vehicle (spec V4), worst first.
 *
 * Built from answers the page already has, and empty when all is well — the
 * strip is absent then rather than reassuring.
 */
export function buildAttention(input: AttentionInput, t: TFunction): AttentionItem[] {
  const items: AttentionItem[] = [];

  const seen = input.lastSeen ? Date.parse(input.lastSeen) : Number.NaN;
  if (!Number.isNaN(seen) && input.now - seen > SILENT_AFTER_MS) {
    items.push({
      key: 'silent',
      tone: 'error',
      text: t('vehiclePage.attention.silent', { age: shortAge(input.now - seen, t) }),
      tab: 'device',
    });
  }

  const due = input.plans
    .filter((plan) => plan.isEnabled && plan.status !== 'OK')
    .sort((a, b) => (a.status === b.status ? 0 : a.status === 'OVERDUE' ? -1 : 1));
  for (const plan of due.slice(0, NAMED_PLANS)) {
    items.push({
      key: `plan-${plan.id}`,
      tone: plan.status === 'OVERDUE' ? 'error' : 'warning',
      text: t('vehiclePage.attention.plan', { name: plan.name, due: dueText(plan.leading, t) }),
      tab: 'maintenance',
    });
  }
  if (due.length > NAMED_PLANS) {
    items.push({
      key: 'plans-more',
      tone: 'warning',
      text: t('vehiclePage.attention.morePlans', { count: due.length - NAMED_PLANS }),
      tab: 'maintenance',
    });
  }

  if (input.unreadAlerts > 0) {
    items.push({
      key: 'alerts',
      tone: 'warning',
      text: t('vehiclePage.attention.alerts', { count: input.unreadAlerts }),
      tab: 'events',
    });
  }

  if (input.drains) {
    items.push({
      key: 'drains',
      tone: 'error',
      text: t('vehiclePage.attention.drains', { count: input.drains }),
      tab: 'fuel',
    });
  }

  return items.sort((a, b) => (a.tone === b.tone ? 0 : a.tone === 'error' ? -1 : 1));
}
