import { describe, expect, it } from 'vitest';
import {
  formatCoords,
  formatCount,
  formatDate,
  formatDuration,
  formatQuantity,
  formatRelativeTime,
  formatTime,
} from './format';

/**
 * The cheapest tests in the repo: pure functions with no native in them.
 *
 * They lived untested beside `Linking` and `Platform` in `utils.ts`, which
 * made them untestable outside a device. The split moved them to a module with
 * nothing native in it, and this file keeps them honest — including the
 * missing-value dash, which is a locale string rather than a literal.
 */

describe('formatDuration', () => {
  it('reads 45m, 2h 15m, 30s', () => {
    expect(formatDuration(30)).toBe('30s');
    expect(formatDuration(45 * 60)).toBe('45m');
    expect(formatDuration(2 * 3600 + 15 * 60)).toBe('2h 15m');
  });

  it('answers the locale dash for what is not a duration', () => {
    expect(formatDuration(NaN)).toBe('—');
    expect(formatDuration(-5)).toBe('—');
  });
});

describe('formatRelativeTime', () => {
  const now = new Date('2026-10-07T12:00:00.000Z');

  it('reads just now, minutes, hours, then days', () => {
    expect(formatRelativeTime(new Date('2026-10-07T11:59:30.000Z'), now)).toBe('just now');
    expect(formatRelativeTime(new Date('2026-10-07T11:48:00.000Z'), now)).toBe('12m ago');
    expect(formatRelativeTime(new Date('2026-10-07T09:00:00.000Z'), now)).toBe('3h ago');
    expect(formatRelativeTime(new Date('2026-10-04T12:00:00.000Z'), now)).toBe('3d ago');
  });

  it('answers the locale dash for what is not a time', () => {
    expect(formatRelativeTime('not a date', now)).toBe('—');
  });
});

describe('formatTime and formatDate', () => {
  it('answer the locale dash for nothing and nonsense', () => {
    expect(formatTime(null)).toBe('—');
    expect(formatTime('nope')).toBe('—');
    expect(formatDate(undefined)).toBe('—');
    expect(formatDate('nope')).toBe('—');
  });
});

describe('formatQuantity', () => {
  it('drops decimals above a thousand and groups the thousands', () => {
    expect(formatQuantity(19457.2)).toBe('19,457');
    expect(formatQuantity(2.345)).toBe('2.35');
    expect(formatQuantity(0)).toBe('0');
  });

  it('answers the locale dash for what is not a number', () => {
    expect(formatQuantity(NaN)).toBe('—');
  });
});

describe('formatCount', () => {
  it('never shows a decimal — there is no half an event', () => {
    expect(formatCount(1500)).toBe('1,500');
    expect(formatCount(2.9)).toBe('3');
  });

  it('answers the locale dash for what is not a number', () => {
    expect(formatCount(Infinity)).toBe('—');
  });
});

describe('formatCoords', () => {
  it('fixes four decimals — about eleven metres, the width of the road', () => {
    expect(formatCoords(52.2297, 21.0122)).toBe('52.2297, 21.0122');
  });

  it('answers the locale dash for what is not a position', () => {
    expect(formatCoords(NaN, 21)).toBe('—');
  });
});
