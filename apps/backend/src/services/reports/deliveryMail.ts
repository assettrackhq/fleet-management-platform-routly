import { describeSchedule, type ReportSchedule } from './schedule.js';
import { localDay } from './timezone.js';

/**
 * Turning a due report into an email.
 *
 * Kept apart from the runner so the awkward half — what the message says, what
 * the file is called, what happens when a recipient list is empty — can be
 * tested without a database, a mail server or a clock.
 */

export interface DeliverableReport {
  id: string;
  name: string;
  description: string | null;
  recipients: string[];
}

interface ReportAttachment {
  filename: string;
  content: string | Buffer;
  contentType: string;
}

export interface ReportMail {
  to: string;
  subject: string;
  text: string;
  html: string;
  attachments: ReportAttachment[];
}

/** The mail path used for reports; the SMTP transport already satisfies it. */
export interface ReportMailTransport {
  send(mail: ReportMail): Promise<void>;
}

const isoDay = (date: Date, zone = 'UTC') => localDay(date, zone);

/** `fleet-summary-2026-08-13.csv` — dated, so a folder of them sorts itself. */
export function attachmentName(
  reportName: string,
  period: { from: Date; to: Date },
  extension = 'csv',
  timeZone = 'UTC'
): string {
  const slug =
    reportName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) || 'report';
  const from = isoDay(period.from, timeZone);
  const to = isoDay(period.to, timeZone);
  const stem = from === to ? `${slug}-${from}` : `${slug}-${from}_${to}`;
  return `${stem}.${extension}`;
}

export interface BuiltReportFile {
  content: string | Buffer;
  contentType: string;
  extension: string;
}

export function buildReportMail(
  report: DeliverableReport,
  schedule: ReportSchedule,
  period: { from: Date; to: Date },
  file: BuiltReportFile,
  recipient: string,
  rowCount: number,
  timeZone = 'UTC'
): ReportMail {
  const range =
    isoDay(period.from, timeZone) === isoDay(period.to, timeZone)
      ? isoDay(period.from, timeZone)
      : `${isoDay(period.from, timeZone)} – ${isoDay(period.to, timeZone)}`;
  const kind = file.extension.toUpperCase();

  const lines = [
    `${report.name} for ${range}.`,
    report.description ? report.description : null,
    `${rowCount} ${rowCount === 1 ? 'row' : 'rows'}, attached as ${kind}.`,
    describeSchedule(schedule),
  ].filter(Boolean) as string[];

  return {
    to: recipient,
    subject: `${report.name} — ${range}`,
    text: lines.join('\n\n'),
    html: lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('\n'),
    attachments: [
      {
        filename: attachmentName(report.name, period, file.extension, timeZone),
        content: file.content,
        contentType: file.contentType,
      },
    ],
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
