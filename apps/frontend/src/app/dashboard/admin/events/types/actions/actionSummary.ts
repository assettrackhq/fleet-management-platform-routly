import type { TFunction } from 'i18next';
import type { EventAction } from '@/lib/api';

export function scopeSummary(t: TFunction, action: EventAction): string {
  const parts: string[] = [];
  if (action.vehicleIds.length)
    parts.push(`${action.vehicleIds.length} ${t('alerts.actions.vehicles')}`);
  if (action.groupIds.length) parts.push(`${action.groupIds.length} ${t('alerts.actions.groups')}`);
  if (action.geofenceIds.length)
    parts.push(`${action.geofenceIds.length} ${t('alerts.actions.geofences')}`);
  return parts.length > 0 ? parts.join(', ') : t('alerts.actions.scopeAll');
}

export function channelSummary(t: TFunction, action: EventAction): string {
  const parts: string[] = [];
  if (action.notifyInApp) parts.push(t('alerts.actions.inApp'));
  if (action.notifyEmail) parts.push(t('alerts.actions.email'));
  if (action.notifyWebhook) parts.push(t('alerts.actions.webhook'));
  if (action.notifyPush) parts.push(t('alerts.actions.push'));
  return parts.join(', ');
}
