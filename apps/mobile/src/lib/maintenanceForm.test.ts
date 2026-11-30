import { describe, expect, it } from 'vitest';
import {
  buildRecordBody,
  dateInputFrom,
  drainQueue,
  type LogWorkValues,
  localDateInput,
  parseDateInput,
  parseDecimal,
  UNPLANNED,
} from './maintenanceForm';

const form = (overrides: Partial<LogWorkValues> = {}): LogWorkValues => ({
  name: 'Oil change',
  planId: UNPLANNED,
  date: '2026-10-06',
  odometer: '',
  hours: '',
  cost: '',
  currency: '',
  vendor: '',
  notes: '',
  ...overrides,
});

describe('a typed amount', () => {
  it('reads a decimal comma as a decimal point', () => {
    expect(parseDecimal('12,50')).toBe(12.5);
    expect(parseDecimal(' 12.50 ')).toBe(12.5);
    expect(parseDecimal('125 000')).toBe(125000);
  });

  it('treats empty as no value and garbage as invalid, never as null', () => {
    expect(parseDecimal('  ')).toBeNull();
    expect(parseDecimal('12,5,0')).toBeUndefined();
    expect(parseDecimal('1.250,50')).toBeUndefined();
    expect(parseDecimal('abc')).toBeUndefined();
    expect(parseDecimal('-3')).toBeUndefined();
  });
});

describe('a typed date', () => {
  it('reads YYYY-MM-DD as local noon on that day', () => {
    const date = parseDateInput('2026-10-06');
    expect(date && [date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([
      2026, 9, 6, 12,
    ]);
    expect(parseDateInput('2026-1-5')?.getDate()).toBe(5);
  });

  it('rejects other spellings, half-cleared input and impossible days', () => {
    expect(parseDateInput('6.10.2026')).toBeNull();
    expect(parseDateInput('2026-10-')).toBeNull();
    expect(parseDateInput('')).toBeNull();
    expect(parseDateInput('2026-02-30')).toBeNull();
  });

  it('prefills with the local calendar day, both ways', () => {
    const lateEvening = new Date(2026, 9, 6, 23, 45);
    expect(localDateInput(lateEvening)).toBe('2026-10-06');
    expect(dateInputFrom(lateEvening.toISOString())).toBe('2026-10-06');
    expect(dateInputFrom(undefined, lateEvening)).toBe('2026-10-06');
    expect(dateInputFrom('garbage', lateEvening)).toBe('2026-10-06');
  });
});

describe('the record body', () => {
  it('names the first field that is wrong', () => {
    expect(buildRecordBody(form({ name: ' ' }))).toEqual({ ok: false, error: 'invalidName' });
    expect(buildRecordBody(form({ date: '6.10.2026' }))).toEqual({
      ok: false,
      error: 'invalidDate',
    });
    expect(buildRecordBody(form({ cost: '12,5,0' }))).toEqual({
      ok: false,
      error: 'invalidNumber',
      field: 'cost',
    });
  });

  it('saves a comma cost as a number and blanks as null', () => {
    const built = buildRecordBody(form({ cost: '12,50', odometer: '125400', currency: 'eur' }));
    expect(built.ok && built.body).toMatchObject({
      cost: 12.5,
      odometerKm: 125400,
      engineHours: null,
      currency: 'EUR',
      planId: null,
      vendor: null,
    });
  });

  it('keeps the original timestamp when an edit leaves the day alone', () => {
    const original = new Date(2026, 9, 6, 23, 45).toISOString();
    const same = buildRecordBody(form({ date: '2026-10-06' }), original);
    expect(same.ok && same.body.performedAt).toBe(original);
    const moved = buildRecordBody(form({ date: '2026-10-05' }), original);
    expect(moved.ok && moved.body.performedAt).toBe(new Date(2026, 9, 5, 12).toISOString());
  });
});

describe('the photo queue', () => {
  it('drops each photo as it lands and stops at the first failure', async () => {
    let queue = ['a', 'b', 'c'];
    let online = false;
    const sent: string[] = [];
    const upload = async (uri: string) => {
      if (uri === 'b' && !online) throw new Error('offline');
      sent.push(uri);
    };
    const drop = (uri: string) => {
      queue = queue.filter((queued) => queued !== uri);
    };

    await expect(drainQueue(queue, upload, drop)).rejects.toThrow('offline');
    expect(queue).toEqual(['b', 'c']);

    online = true;
    await drainQueue(queue, upload, drop);
    expect(queue).toEqual([]);
    expect(sent).toEqual(['a', 'b', 'c']);
  });
});
