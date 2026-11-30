import { describe, expect, it } from 'vitest';
import { describeSchedule, isDue, lastOccurrence, parseSchedule, periodFor } from '../schedule.js';

/**
 * A scheduled report that fires twice, or covers the wrong week, is worse than
 * one that never fires: the recipient cannot tell which of the two numbers is
 * the real one. The awkward cases live here — the run that has never happened,
 * the month with no 31st, the report that must describe the period *before* it
 * runs rather than the one it starts.
 */

const at = (iso: string) => new Date(iso);

describe('parsing a stored schedule', () => {
  it('reads the three shapes it writes', () => {
    expect(parseSchedule('daily:06:00')).toEqual({ frequency: 'daily', hour: 6, minute: 0 });
    expect(parseSchedule('weekly:1:07:30')).toEqual({
      frequency: 'weekly',
      weekday: 1,
      hour: 7,
      minute: 30,
    });
    expect(parseSchedule('monthly:15:23:59')).toEqual({
      frequency: 'monthly',
      day: 15,
      hour: 23,
      minute: 59,
    });
  });

  it('refuses what it cannot honour', () => {
    // A 32nd does not exist, so the interface never offers one.
    expect(parseSchedule('monthly:32:06:00')).toBeNull();
    expect(parseSchedule('weekly:8:06:00')).toBeNull();
    expect(parseSchedule('daily:24:00')).toBeNull();
    expect(parseSchedule('daily:6:00')).toBeNull();
    expect(parseSchedule('hourly:06:00')).toBeNull();
    expect(parseSchedule('')).toBeNull();
    expect(parseSchedule(null)).toBeNull();
  });
});

describe('when a report is due', () => {
  const daily = parseSchedule('daily:06:00')!;

  it('does not backfill the moment it is saved', () => {
    // Saved at 05:00 today: yesterday's six o'clock is not its business.
    const savedAt = at('2026-08-14T05:00:00Z');
    expect(isDue(daily, at('2026-08-14T05:00:01Z'), savedAt)).toBe(false);
  });

  it('runs at the first occurrence after it was saved', () => {
    const savedAt = at('2026-08-14T05:00:00Z');
    expect(isDue(daily, at('2026-08-14T06:00:00Z'), savedAt)).toBe(true);
  });

  it('does not run twice for the same occurrence', () => {
    const ranAt = at('2026-08-14T06:01:00Z');
    expect(isDue(daily, at('2026-08-14T09:00:00Z'), ranAt)).toBe(false);
    expect(isDue(daily, at('2026-08-14T23:59:00Z'), ranAt)).toBe(false);
  });

  it('comes due again the next day', () => {
    expect(isDue(daily, at('2026-08-15T06:00:00Z'), at('2026-08-14T06:01:00Z'))).toBe(true);
  });

  it('runs a missed occurrence rather than skipping it', () => {
    // The server was down for two days; the report still owes one run.
    expect(isDue(daily, at('2026-08-16T06:30:00Z'), at('2026-08-13T06:01:00Z'))).toBe(true);
  });

  it('honours the weekday of a weekly schedule', () => {
    const weekly = parseSchedule('weekly:1:06:00')!; // Mondays
    // 2026-08-14 is a Friday: the last Monday occurrence was the 10th.
    expect(lastOccurrence(weekly, at('2026-08-14T09:00:00Z')).toISOString()).toBe(
      '2026-08-10T06:00:00.000Z'
    );
    expect(isDue(weekly, at('2026-08-14T09:00:00Z'), at('2026-08-10T06:01:00Z'))).toBe(false);
    expect(isDue(weekly, at('2026-08-17T06:00:00Z'), at('2026-08-10T06:01:00Z'))).toBe(true);
  });

  it('honours the day of a monthly schedule', () => {
    const monthly = parseSchedule('monthly:1:06:00')!;
    expect(lastOccurrence(monthly, at('2026-08-14T09:00:00Z')).toISOString()).toBe(
      '2026-08-01T06:00:00.000Z'
    );
    // Before this month's day has come round, the last one was in July.
    expect(lastOccurrence(monthly, at('2026-03-01T05:00:00Z')).toISOString()).toBe(
      '2026-02-01T06:00:00.000Z'
    );
  });
});

describe('the period a run covers', () => {
  it('a daily report is about yesterday, not about this morning', () => {
    const { from, to } = periodFor(parseSchedule('daily:06:00')!, at('2026-08-14T06:00:00Z'));
    expect(from.toISOString()).toBe('2026-08-13T00:00:00.000Z');
    expect(to.toISOString()).toBe('2026-08-13T23:59:59.999Z');
  });

  it('a weekly report covers the seven completed days', () => {
    const { from, to } = periodFor(parseSchedule('weekly:1:06:00')!, at('2026-08-17T06:00:00Z'));
    expect(from.toISOString()).toBe('2026-08-10T00:00:00.000Z');
    expect(to.toISOString()).toBe('2026-08-16T23:59:59.999Z');
  });

  it('a monthly report covers the month before it', () => {
    const { from, to } = periodFor(parseSchedule('monthly:1:06:00')!, at('2026-08-01T06:00:00Z'));
    expect(from.toISOString()).toBe('2026-07-01T00:00:00.000Z');
    expect(to.toISOString()).toBe('2026-07-31T23:59:59.999Z');
  });
});

describe('describing a schedule', () => {
  it('reads back the way it was chosen', () => {
    expect(describeSchedule(parseSchedule('daily:06:00')!)).toBe('Every day at 06:00');
    expect(describeSchedule(parseSchedule('weekly:1:07:30')!)).toBe('Every Monday at 07:30');
    expect(describeSchedule(parseSchedule('monthly:15:09:00')!)).toBe(
      'On day 15 of each month at 09:00'
    );
  });
});
