import { describe, expect, it } from 'vitest';
import { attachmentName, buildReportMail } from '../delivery.js';
import { isDue, lastOccurrence, parseSchedule, periodFor } from '../schedule.js';

const date = (iso: string) => new Date(iso);

describe('organisation-local report schedules', () => {
  it.each([
    ['Europe/Stockholm', '2026-03-28T05:00:00Z', '2026-03-28T05:00:00.000Z'],
    ['Europe/Stockholm', '2026-03-29T04:00:00Z', '2026-03-29T04:00:00.000Z'],
    ['America/New_York', '2026-03-07T11:00:00Z', '2026-03-07T11:00:00.000Z'],
    ['America/New_York', '2026-03-08T10:00:00Z', '2026-03-08T10:00:00.000Z'],
  ])('keeps six o’clock local across DST in %s at %s', (zone, now, expected) => {
    const schedule = parseSchedule('daily:06:00')!;
    expect(lastOccurrence(schedule, date(now), zone).toISOString()).toBe(expected);
    expect(isDue(schedule, date(now), date('2026-03-06T00:00:00Z'), zone)).toBe(true);
  });

  it('moves a nonexistent New York time forward through the spring gap', () => {
    const schedule = parseSchedule('daily:02:30')!;
    expect(
      lastOccurrence(schedule, date('2026-03-08T07:30:00Z'), 'America/New_York').toISOString()
    ).toBe('2026-03-08T07:30:00.000Z');
    expect(
      isDue(
        schedule,
        date('2026-03-08T07:29:00Z'),
        date('2026-03-07T08:00:00Z'),
        'America/New_York'
      )
    ).toBe(false);
  });

  it('runs only once during a repeated hour in Stockholm', () => {
    const schedule = parseSchedule('daily:02:30')!;
    const now = date('2026-10-25T01:45:00Z');
    expect(lastOccurrence(schedule, now, 'Europe/Stockholm').toISOString()).toBe(
      '2026-10-25T00:30:00.000Z'
    );
    expect(isDue(schedule, now, date('2026-10-25T00:31:00Z'), 'Europe/Stockholm')).toBe(false);
  });

  it.each([
    [
      'Europe/Stockholm',
      '2026-03-30T04:00:00Z',
      '2026-03-28T23:00:00.000Z',
      '2026-03-29T21:59:59.999Z',
    ],
    [
      'America/New_York',
      '2026-11-02T11:00:00Z',
      '2026-11-01T04:00:00.000Z',
      '2026-11-02T04:59:59.999Z',
    ],
  ])('covers a completed local day across DST in %s', (zone, run, from, to) => {
    const period = periodFor(parseSchedule('daily:06:00')!, date(run), zone);
    expect(period.from.toISOString()).toBe(from);
    expect(period.to.toISOString()).toBe(to);
  });

  it('uses the local weekday and month day, clamping shorter months', () => {
    expect(
      lastOccurrence(
        parseSchedule('weekly:1:00:30')!,
        date('2026-08-17T01:00:00Z'),
        'Europe/Stockholm'
      ).toISOString()
    ).toBe('2026-08-16T22:30:00.000Z');
    expect(
      lastOccurrence(
        parseSchedule('monthly:31:06:00')!,
        date('2026-02-28T12:00:00Z'),
        'America/New_York'
      ).toISOString()
    ).toBe('2026-02-28T11:00:00.000Z');
  });

  it('labels attachments and email with the calendar day the local period covers', () => {
    const schedule = parseSchedule('daily:06:00')!;
    const period = periodFor(schedule, date('2026-03-30T04:00:00Z'), 'Europe/Stockholm');
    expect(attachmentName('Fleet', period, 'csv', 'Europe/Stockholm')).toBe('fleet-2026-03-29.csv');
    const mail = buildReportMail(
      { id: 't', name: 'Fleet', description: null, recipients: [] },
      schedule,
      period,
      { content: '', contentType: 'text/csv', extension: 'csv' },
      'ops@example.com',
      1,
      'Europe/Stockholm'
    );
    expect(mail.subject).toBe('Fleet — 2026-03-29');
  });
});
