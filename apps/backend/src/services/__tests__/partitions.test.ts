import { describe, expect, it } from 'vitest';
import { PARTITIONED_TABLES } from '../../../scripts/lib/baseline.js';
import {
  nextPeriod,
  PARTITIONED,
  parsePartition,
  partitionName,
  periodStart,
} from '../partitions.js';
import { RETENTION_RULES } from '../retentionRules.js';

describe('partition names and ranges', () => {
  it('names a month and a day, and reads the range back', () => {
    const month = periodStart(new Date('2026-10-31T23:59:59Z'), 'month');
    expect(partitionName('event', month, 'month')).toBe('event_202610');
    expect(nextPeriod(month, 'month').toISOString()).toBe('2026-11-01T00:00:00.000Z');

    const day = periodStart(new Date('2026-12-31T23:59:59Z'), 'day');
    expect(partitionName('telemetry', day, 'day')).toBe('telemetry_20261231');
    expect(nextPeriod(day, 'day').toISOString()).toBe('2027-01-01T00:00:00.000Z');

    expect(parsePartition('event', 'event_202612')).toEqual({
      name: 'event_202612',
      from: new Date('2026-12-01T00:00:00Z'),
      to: new Date('2027-01-01T00:00:00Z'),
    });
    expect(parsePartition('telemetry', 'telemetry_20260228')?.to).toEqual(
      new Date('2026-03-01T00:00:00Z')
    );
  });

  it('does not take the default partition or another table for a range', () => {
    expect(parsePartition('event', 'event_default')).toBeNull();
    expect(parsePartition('event', 'event_hourly_202610')).toBeNull();
  });
});

describe('the partitioned tables', () => {
  it('are the ones the baseline partitions, on the same column', () => {
    expect(Object.fromEntries(PARTITIONED.map((p) => [p.table, p.column]))).toEqual(
      PARTITIONED_TABLES
    );
  });

  it('each have a retention rule, and alerts are pruned before the events they name', () => {
    const order = RETENTION_RULES.map((rule) => rule.table);
    for (const { rule } of PARTITIONED) expect(order).toContain(rule);
    expect(order.indexOf('Alert')).toBeLessThan(order.indexOf('Event'));
    expect(order.indexOf('Notification')).toBeLessThan(order.indexOf('Event'));
  });
});
