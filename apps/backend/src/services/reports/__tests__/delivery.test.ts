import { describe, expect, it, vi } from 'vitest';
import { attachmentName, buildReportMail, deliverReport } from '../delivery.js';
import { parseSchedule } from '../schedule.js';

const schedule = parseSchedule('daily:06:00')!;
const runAt = new Date('2026-08-14T06:00:00Z');

describe('the message itself', () => {
  it('one bounced address does not cancel the others', async () => {
    const send = vi.fn(async (mail: { to: string }) => {
      if (mail.to === 'bad@example.com') throw new Error('unknown recipient');
    });

    const outcome = await deliverReport(
      {
        id: 'rep_1',
        name: 'Fleet summary',
        description: null,
        recipients: ['bad@example.com', 'ops@example.com'],
      },
      schedule,
      runAt,
      async () => ({
        file: { content: 'a\n1\n', contentType: 'text/csv; charset=utf-8', extension: 'csv' },
        report: { rows: [1] } as never,
      }),
      { send }
    );

    expect(outcome).toMatchObject({ status: 'sent', sent: 1 });
    expect(outcome.error).toContain('bad@example.com');
    expect(outcome.deliveries).toEqual([
      { recipient: 'bad@example.com', status: 'FAILED', error: 'unknown recipient', sentAt: null },
      { recipient: 'ops@example.com', status: 'SENT', error: null, sentAt: expect.any(Date) },
    ]);
  });

  it('says so rather than reporting success when nobody is listed', async () => {
    const outcome = await deliverReport(
      { id: 'rep_1', name: 'Fleet summary', description: null, recipients: [] },
      schedule,
      runAt,
      async () => ({
        file: { content: '', contentType: 'text/csv; charset=utf-8', extension: 'csv' },
        report: { rows: [] } as never,
      }),
      { send: vi.fn() }
    );

    expect(outcome).toEqual({ status: 'skipped', sent: 0, error: 'No recipients' });
  });

  it('names the attachment after the report and the period it covers', () => {
    const period = { from: new Date('2026-08-13T00:00:00Z'), to: new Date('2026-08-13T23:59:59Z') };
    expect(attachmentName('Fleet summary', period)).toBe('fleet-summary-2026-08-13.csv');
    expect(attachmentName('Fleet summary', period, 'pdf')).toBe('fleet-summary-2026-08-13.pdf');

    const week = { from: new Date('2026-08-10T00:00:00Z'), to: new Date('2026-08-16T23:59:59Z') };
    expect(attachmentName('Fleet summary', week)).toBe('fleet-summary-2026-08-10_2026-08-16.csv');
  });

  it('tells the reader what period the numbers are for', () => {
    const period = { from: new Date('2026-08-13T00:00:00Z'), to: new Date('2026-08-13T23:59:59Z') };
    const mail = buildReportMail(
      { id: 'rep_1', name: 'Fleet summary', description: null, recipients: [] },
      schedule,
      period,
      { content: 'csv', contentType: 'text/csv; charset=utf-8', extension: 'csv' },
      'ops@example.com',
      12
    );

    expect(mail.subject).toBe('Fleet summary — 2026-08-13');
    expect(mail.text).toContain('12 rows');
    expect(mail.text).toContain('Every day at 06:00');
    expect(mail.attachments[0].filename).toBe('fleet-summary-2026-08-13.csv');
  });
});
