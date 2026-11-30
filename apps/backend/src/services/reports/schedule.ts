import { wallClock, wallToInstant } from './timezone.js';

type Frequency = 'daily' | 'weekly' | 'monthly';

export interface ReportSchedule {
  frequency: Frequency;
  /** Hour of the day, 0-23, in the organisation time zone. */
  hour: number;
  minute: number;
  /** ISO weekday, 1 (Monday) to 7 (Sunday). Weekly only. */
  weekday?: number;
  /** Day of the month, 1-31. Monthly only; clamped to the final day in shorter months. */
  day?: number;
}

const TIME = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function parseSchedule(value: string | null | undefined): ReportSchedule | null {
  if (!value) return null;
  const parts = value.trim().split(':');

  if (parts[0] === 'daily' && parts.length === 3) {
    const time = `${parts[1]}:${parts[2]}`;
    if (!TIME.test(time)) return null;
    return { frequency: 'daily', hour: Number(parts[1]), minute: Number(parts[2]) };
  }

  if ((parts[0] === 'weekly' || parts[0] === 'monthly') && parts.length === 4) {
    const time = `${parts[2]}:${parts[3]}`;
    if (!TIME.test(time)) return null;
    const n = Number(parts[1]);
    if (!Number.isInteger(n)) return null;

    if (parts[0] === 'weekly') {
      if (n < 1 || n > 7) return null;
      return { frequency: 'weekly', weekday: n, hour: Number(parts[2]), minute: Number(parts[3]) };
    }
    if (n < 1 || n > 31) return null;
    return { frequency: 'monthly', day: n, hour: Number(parts[2]), minute: Number(parts[3]) };
  }

  return null;
}

/** The most recent moment this schedule should have fired, at or before `now`. */
export function lastOccurrence(schedule: ReportSchedule, now: Date, timeZone = 'UTC'): Date {
  const local = wallClock(now, timeZone);
  local.setUTCHours(schedule.hour, schedule.minute, 0, 0);
  if (schedule.frequency === 'weekly') {
    const weekday = local.getUTCDay() || 7;
    local.setUTCDate(local.getUTCDate() - ((weekday - (schedule.weekday ?? 1) + 7) % 7));
  } else if (schedule.frequency === 'monthly') {
    setMonthDay(local, schedule.day ?? 1);
  }
  let instant = wallToInstant(local, timeZone);
  if (instant > now) {
    if (schedule.frequency === 'monthly') {
      local.setUTCDate(1);
      local.setUTCMonth(local.getUTCMonth() - 1);
      setMonthDay(local, schedule.day ?? 1);
    } else local.setUTCDate(local.getUTCDate() - (schedule.frequency === 'weekly' ? 7 : 1));
    instant = wallToInstant(local, timeZone);
  }
  return instant;
}

function setMonthDay(date: Date, day: number): void {
  const last = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate();
  date.setUTCDate(Math.min(day, last));
}

/**
 * Whether the report owes a run.
 *
 * `since` is when it last ran, or — for one that never has — when it was saved.
 * Without that baseline a report saved at five in the morning would fire a
 * second later for yesterday's occurrence, and its first delivery would be a
 * backfill nobody asked for.
 *
 * A missed occurrence is still owed: a server down for two days runs the report
 * once when it comes back, rather than pretending the period never happened.
 */
export function isDue(
  schedule: ReportSchedule,
  now: Date,
  since: Date | null | undefined,
  timeZone = 'UTC'
): boolean {
  const occurrence = lastOccurrence(schedule, now, timeZone);
  if (occurrence > now) return false;
  if (!since) return true;
  return since < occurrence;
}

/**
 * The window the report covers: the completed period before the run, so a daily
 * report sent at six in the morning is about yesterday and not about the six
 * hours of today that happen to have elapsed.
 */
export function periodFor(
  schedule: ReportSchedule,
  runAt: Date,
  timeZone = 'UTC'
): { from: Date; to: Date } {
  const end = wallClock(runAt, timeZone);
  end.setUTCHours(0, 0, 0, 0);
  const start = new Date(end);
  if (schedule.frequency === 'daily') start.setUTCDate(start.getUTCDate() - 1);
  else if (schedule.frequency === 'weekly') start.setUTCDate(start.getUTCDate() - 7);
  else {
    const day = start.getUTCDate();
    start.setUTCDate(1);
    start.setUTCMonth(start.getUTCMonth() - 1);
    setMonthDay(start, day);
  }
  return {
    from: wallToInstant(start, timeZone),
    to: new Date(wallToInstant(end, timeZone).getTime() - 1),
  };
}

/** One line a person can read back, for the interface and the email. */
export function describeSchedule(schedule: ReportSchedule): string {
  const time = `${String(schedule.hour).padStart(2, '0')}:${String(schedule.minute).padStart(2, '0')}`;
  if (schedule.frequency === 'daily') return `Every day at ${time}`;

  if (schedule.frequency === 'weekly') {
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    return `Every ${days[(schedule.weekday ?? 1) - 1]} at ${time}`;
  }

  return `On day ${schedule.day} of each month at ${time}`;
}
