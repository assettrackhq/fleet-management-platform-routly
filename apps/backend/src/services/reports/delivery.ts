import type { FastifyBaseLogger } from 'fastify';
import {
  type BuiltReportFile,
  buildReportMail,
  type DeliverableReport,
  type ReportMailTransport,
} from './deliveryMail.js';
import { periodFor, type ReportSchedule } from './schedule.js';
import type { Report } from './types.js';

export * from './deliveryMail.js';

interface RecipientOutcome {
  recipient: string;
  status: 'SENT' | 'FAILED';
  error: string | null;
  sentAt: Date | null;
}

export interface DeliveryOutcome {
  deliveries?: RecipientOutcome[];
  status: 'sent' | 'skipped' | 'failed';
  sent: number;
  error?: string;
}

/**
 * Sends one report to everyone on its list.
 *
 * A failure for one recipient does not cancel the others, and the outcome is
 * recorded rather than thrown: a mail server refusing one address must not stop
 * the next report in the queue from going out.
 */
export async function deliverReport(
  report: DeliverableReport,
  schedule: ReportSchedule,
  runAt: Date,
  build: (period: { from: Date; to: Date }) => Promise<{ file: BuiltReportFile; report: Report }>,
  transport: ReportMailTransport | null,
  logger?: FastifyBaseLogger,
  timeZone = 'UTC'
): Promise<DeliveryOutcome> {
  if (report.recipients.length === 0) {
    return { status: 'skipped', sent: 0, error: 'No recipients' };
  }
  if (!transport) {
    // Email is off. Saying so beats a silent no-op the operator discovers weeks
    // later when a customer asks where their reports went.
    return { status: 'skipped', sent: 0, error: 'Email is not configured (SMTP_HOST unset)' };
  }

  const period = periodFor(schedule, runAt, timeZone);
  const { file, report: generated } = await build(period);
  const rowCount = generated.rows?.length ?? 0;

  const deliveries: RecipientOutcome[] = [];
  let sent = 0;
  const failures: string[] = [];

  for (const recipient of report.recipients) {
    try {
      await transport.send(
        buildReportMail(report, schedule, period, file, recipient, rowCount, timeZone)
      );
      sent += 1;
      deliveries.push({ recipient, status: 'SENT', error: null, sentAt: new Date() });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      failures.push(`${recipient}: ${message}`);
      deliveries.push({ recipient, status: 'FAILED', error: message, sentAt: null });
      logger?.warn(
        { reportId: report.id, recipient, err: error },
        'Scheduled report not delivered'
      );
    }
  }

  if (sent === 0) return { status: 'failed', sent, error: failures.join('; '), deliveries };
  return {
    status: 'sent',
    sent,
    deliveries,
    error: failures.length > 0 ? `Partial: ${failures.join('; ')}` : undefined,
  };
}
