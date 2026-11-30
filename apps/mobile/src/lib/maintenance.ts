import type { UserRole } from '@routly/shared';
import i18n from '@/i18n';
import type { MaintenanceLeg, MaintenancePlanStatus, User } from '@/types';
import { formatCount, formatDate } from './format';

/**
 * The words and permissions around a maintenance plan.
 *
 * Row buttons follow the server's rule exactly now that the record payload carries
 * `createdById`: managers are offered Edit/Delete on every visible row, a
 * USER only on rows they created. The server enforces the same rule, so a
 * stale client can at worst show a button that 403s.
 */

export function planStatusTone(status: MaintenancePlanStatus): 'success' | 'warning' | 'danger' {
  switch (status) {
    case 'OVERDUE':
      return 'danger';
    case 'DUE_SOON':
      return 'warning';
    case 'OK':
      return 'success';
  }
}

/**
 * The document watch bands: a date in the past is expired, one within
 * 30 days is expiring, anything further out — or absent, or unparseable — is
 * not this row's business. Same bands the backend's `collectDocumentExpiries`
 * notifies on, so the screen and the inbox agree.
 */
const EXPIRY_WARNING_DAYS = 30;

export function expiryTone(
  value: string | null | undefined,
  now: number = Date.now()
): 'danger' | 'warning' | null {
  if (!value) return null;
  const ms = new Date(value).getTime();
  if (Number.isNaN(ms)) return null;
  if (ms < now) return 'danger';
  if (ms < now + EXPIRY_WARNING_DAYS * 24 * 60 * 60 * 1000) return 'warning';
  return null;
}

const MANAGER_ROLES: UserRole[] = ['MANAGER', 'ADMIN', 'SUPER_ADMIN'];

export function isManagerLike(role: UserRole | undefined): boolean {
  return role !== undefined && MANAGER_ROLES.includes(role);
}

export function canEditRecord(user: Pick<User, 'id' | 'role'> | undefined | null): boolean {
  if (!user) return false;
  // Everyone signed in can log work; managers can touch any row, and a
  // USER's own rows are enforced server-side — see the module comment.
  return isManagerLike(user.role) || user.role === 'USER';
}

/** Whether this identity may be offered Edit/Delete on a given row. */
export function canManageRecord(
  user: Pick<User, 'id' | 'role'> | undefined | null,
  record: { id: string; createdById?: string | null }
): boolean {
  if (!user) return false;
  if (isManagerLike(user.role)) return true;
  return user.role === 'USER' && record.createdById === user.id;
}

/**
 * The nearest leg in the garage's words: kilometres, engine hours, or a date.
 * A leg with no reading says so rather than reading as zero — zero
 * kilometres remaining on a truck with no odometer is how a plan gets
 * completed against nothing.
 */
export function legLabel(leg: MaintenanceLeg): string {
  if (!leg.hasReading) return i18n.t('maintenance.leg.noReading');
  const remaining = Math.round(leg.remaining);
  const overdue = i18n.t('maintenance.leg.overdue');
  switch (leg.basis) {
    case 'DISTANCE':
      return remaining <= 0
        ? overdue
        : i18n.t('maintenance.leg.kmLeft', { value: formatCount(remaining) });
    case 'ENGINE_HOURS':
      return remaining <= 0
        ? overdue
        : i18n.t('maintenance.leg.hoursLeft', { value: formatCount(remaining) });
    case 'TIME': {
      if (typeof leg.dueAt === 'string') {
        const date = new Date(leg.dueAt);
        if (!Number.isNaN(date.getTime())) {
          return i18n.t('maintenance.leg.due', { date: formatDate(date) });
        }
      }
      return remaining <= 0
        ? overdue
        : i18n.t('maintenance.leg.daysLeft', { value: formatCount(remaining) });
    }
  }
}
