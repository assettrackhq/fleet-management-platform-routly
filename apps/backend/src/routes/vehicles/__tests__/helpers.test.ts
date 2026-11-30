import { describe, expect, it } from 'vitest';
import { resolveRange } from '../helpers.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function spanDays(start: Date, endExclusive: Date): number {
  return Math.round((endExclusive.getTime() - start.getTime()) / DAY_MS);
}

describe('resolveRange (dashboard period windows)', () => {
  it('spans a multi-day inclusive range (from..to)', () => {
    // Mar 1 .. Mar 7 inclusive = 7 days
    const { start, endExclusive } = resolveRange({ from: '2024-03-01', to: '2024-03-07' });
    expect(spanDays(start, endExclusive)).toBe(7);
  });

  it('treats a single from/to day as one day', () => {
    const { start, endExclusive } = resolveRange({ from: '2024-03-05', to: '2024-03-05' });
    expect(spanDays(start, endExclusive)).toBe(1);
  });

  it('falls back to a single day for `date` only', () => {
    const { start, endExclusive } = resolveRange({ date: '2024-03-05' });
    expect(spanDays(start, endExclusive)).toBe(1);
  });

  it('defaults to a single day (today) when nothing is provided', () => {
    const { start, endExclusive } = resolveRange({});
    expect(spanDays(start, endExclusive)).toBe(1);
  });

  it('spans a full month range', () => {
    const { start, endExclusive } = resolveRange({ from: '2024-04-01', to: '2024-04-30' });
    expect(spanDays(start, endExclusive)).toBe(30);
  });
});
