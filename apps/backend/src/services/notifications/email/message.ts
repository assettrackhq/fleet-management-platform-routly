import type { NotificationSeverity } from '@prisma/client';

/**
 * Renders a notification as an email.
 *
 * Plain and factual: what happened, to which vehicle, when, and a link into the
 * app. Someone reading this on a phone at night wants the fact, not a layout.
 */

export interface MailableNotification {
  type: string;
  title: string;
  message: string;
  severity: NotificationSeverity;
  vehicleId: string;
  vehicleName: string;
  timestamp: Date;
}

const SEVERITY_PREFIX: Record<NotificationSeverity, string> = {
  CRITICAL: '[Critical] ',
  WARNING: '[Warning] ',
  INFO: '',
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatWhen(timestamp: Date): string {
  return `${timestamp.toISOString().replace('T', ' ').slice(0, 16)} UTC`;
}

export function buildSubject(notifications: MailableNotification[]): string {
  const [first] = notifications;
  if (!first) return 'Routly notification';

  const prefix = SEVERITY_PREFIX[first.severity];
  if (notifications.length === 1) return `${prefix}${first.title}`;

  // Several events of one kind arrived together; say so rather than sending one
  // message per event.
  return `${prefix}${first.title} and ${notifications.length - 1} more`;
}

export function buildTextBody(notifications: MailableNotification[], appUrl: string): string {
  const lines = notifications.map(
    (n) => `- ${formatWhen(n.timestamp)} — ${n.vehicleName}: ${n.message}`
  );

  const link = appUrl ? `\n\nOpen Routly: ${appUrl}/dashboard` : '';
  const footer = '\n\nTo stop these, turn the category off in Settings → Notifications.';

  return `${lines.join('\n')}${link}${footer}`;
}

export function buildHtmlBody(notifications: MailableNotification[], appUrl: string): string {
  const rows = notifications
    .map(
      (n) =>
        `<tr>` +
        `<td style="padding:6px 12px 6px 0;color:#6b7280;white-space:nowrap;">${escapeHtml(formatWhen(n.timestamp))}</td>` +
        `<td style="padding:6px 12px 6px 0;font-weight:600;">${escapeHtml(n.vehicleName)}</td>` +
        `<td style="padding:6px 0;">${escapeHtml(n.message)}</td>` +
        `</tr>`
    )
    .join('');

  const link = appUrl
    ? `<p style="margin:20px 0 0;"><a href="${escapeHtml(appUrl)}/dashboard" style="color:#10b981;">Open Routly</a></p>`
    : '';

  return (
    `<div style="font-family:system-ui,-apple-system,sans-serif;font-size:14px;color:#111827;">` +
    `<table style="border-collapse:collapse;">${rows}</table>` +
    link +
    `<p style="margin:20px 0 0;font-size:12px;color:#6b7280;">` +
    `To stop these, turn the category off in Settings → Notifications.</p>` +
    `</div>`
  );
}
