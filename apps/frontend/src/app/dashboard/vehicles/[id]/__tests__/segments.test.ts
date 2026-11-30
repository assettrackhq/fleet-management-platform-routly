import { describe, expect, it } from 'vitest';
import { buildDaySegments, dayBounds } from '@/components/vehicle/overview/day/segments';
import type { Activity } from '@/lib/api';

const DAY = '2026-10-05';
const { start } = dayBounds(DAY);
const at = (hours: number) => new Date(start + hours * 3_600_000).toISOString();

const span = (type: string, from: number, to: number | null): Activity =>
  ({
    id: `${type}-${from}`,
    vehicleId: 'v1',
    type,
    begin: at(from),
    end: to === null ? null : at(to),
    metrics: {},
  }) as unknown as Activity;

const hours = (segments: ReturnType<typeof buildDaySegments>) =>
  segments.map((s) => [s.kind, (s.start - start) / 3_600_000, (s.end - start) / 3_600_000]);

describe('buildDaySegments', () => {
  it('covers the whole day, and what nothing covers is no data', () => {
    const day = buildDaySegments([span('parking', 0, 8), span('trip', 8, 9)], DAY, Date.now());
    expect(hours(day)).toEqual([
      ['parking', 0, 8],
      ['moving', 8, 9],
      ['nodata', 9, 24],
    ]);
  });

  it('lets a trip win over the idling inside it', () => {
    const day = buildDaySegments([span('idle', 7.5, 8.5), span('trip', 8, 9)], DAY, Date.now());
    expect(hours(day)).toEqual([
      ['nodata', 0, 7.5],
      ['idle', 7.5, 8],
      ['moving', 8, 9],
      ['nodata', 9, 24],
    ]);
  });

  it('merges a stop into the parking it began', () => {
    const day = buildDaySegments([span('stop', 0, 1), span('parking', 1, 24)], DAY, Date.now());
    expect(hours(day)).toEqual([['parking', 0, 24]]);
  });

  it('runs an open interval to now and stops the day there', () => {
    const now = start + 10 * 3_600_000;
    const day = buildDaySegments([span('parking', 0, 9), span('trip', 9, null)], DAY, now);
    expect(hours(day)).toEqual([
      ['parking', 0, 9],
      ['moving', 9, 10],
    ]);
  });

  it('clips an interval that started the evening before', () => {
    const day = buildDaySegments([span('parking', -6, 7)], DAY, Date.now());
    expect(hours(day)[0]).toEqual(['parking', 0, 7]);
  });

  it('is empty for a day that has not begun', () => {
    expect(buildDaySegments([], DAY, start - 1)).toEqual([]);
  });
});
