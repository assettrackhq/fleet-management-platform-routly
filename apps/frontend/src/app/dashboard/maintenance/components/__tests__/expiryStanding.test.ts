import { afterEach, describe, expect, it, vi } from 'vitest';
import { DOCUMENT_EXPIRING_DAYS, documentState, expiryDay } from '@/lib/expiryStanding';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

/** Pins the clock to 2026-10-15 at the given local time in the given zone. */
function at(zone: string, hour: number, minute: number) {
  vi.stubEnv('TZ', zone);
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(2026, 9, 15, hour, minute));
}

/** The reader's calendar day `days` from today, as a date picker stores it. */
function dayFromToday(days: number): string {
  const now = new Date();
  const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${day.getFullYear()}-${pad(day.getMonth() + 1)}-${pad(day.getDate())}`;
}

// Half an hour after midnight in Warsaw it is still yesterday in UTC: a test
// that names "today" from the UTC clock hands the code yesterday's date.
describe.each([
  ['UTC', 23, 59],
  ['UTC', 0, 30],
  ['UTC', 12, 0],
  ['Europe/Warsaw', 23, 59],
  ['Europe/Warsaw', 0, 30],
  ['Europe/Warsaw', 12, 0],
])('documentState at %s %i:%i', (zone, hour, minute) => {
  it('marks a past date expired', () => {
    at(zone, hour, minute);
    expect(documentState(dayFromToday(-1))).toEqual({ standing: 'expired', daysUntil: -1 });
  });

  it('marks today expiring, not expired', () => {
    at(zone, hour, minute);
    expect(documentState(dayFromToday(0))).toEqual({ standing: 'expiring', daysUntil: 0 });
  });

  it(`warns within ${DOCUMENT_EXPIRING_DAYS} days and stays quiet beyond`, () => {
    at(zone, hour, minute);
    // 2026-10-25 is a 25-hour day in Warsaw; both bands span it.
    expect(documentState(dayFromToday(DOCUMENT_EXPIRING_DAYS)).standing).toBe('expiring');
    expect(documentState(dayFromToday(DOCUMENT_EXPIRING_DAYS + 1)).standing).toBe('ok');
  });
});

describe('documentState', () => {
  it('counts whole days across a clock change', () => {
    vi.stubEnv('TZ', 'Europe/Warsaw');
    // 2026-10-25 has 25 hours in Warsaw, 2026-03-29 has 23.
    expect(documentState('2026-10-26', new Date(2026, 9, 24, 23, 59)).daysUntil).toBe(2);
    expect(documentState('2026-03-30', new Date(2026, 2, 28, 0, 30)).daysUntil).toBe(2);
  });

  it('answers unknown when no date was ever entered', () => {
    expect(documentState(null)).toEqual({ standing: 'unknown', daysUntil: null });
    expect(documentState(undefined)).toEqual({ standing: 'unknown', daysUntil: null });
    expect(documentState('not-a-date')).toEqual({ standing: 'unknown', daysUntil: null });
  });

  it('reads a stored UTC midnight as its calendar day west of Greenwich', () => {
    vi.stubEnv('TZ', 'America/New_York');
    // 20:00 on the 5th in New York is already the 6th in UTC; the document
    // expiring on the 6th is not expired on the evening of the 5th.
    const evening = new Date(2026, 9, 5, 20, 0);
    const state = documentState('2026-10-06T00:00:00.000Z', evening);
    expect(state).toEqual({ standing: 'expiring', daysUntil: 1 });
    expect(expiryDay('2026-10-06T00:00:00.000Z')?.getDate()).toBe(6);
    expect(documentState('2026-10-05T00:00:00.000Z', evening).standing).toBe('expiring');
  });
});
