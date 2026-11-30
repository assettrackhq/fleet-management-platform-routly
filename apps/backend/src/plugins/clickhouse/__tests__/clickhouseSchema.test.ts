import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  listMigrations,
  render,
  statements,
  TTL_DAYS,
} from '../../../../scripts/lib/clickhouseSchema.js';

/**
 * What the first migration promises about the telemetry tables. These are the
 * decisions that cost something to get wrong later: a retention the app
 * cannot answer from, a partitioning TTL cannot drop whole, a latest position
 * that loses columns.
 */

const [baseline] = listMigrations();
const prod = render(readFileSync(baseline.file, 'utf8'), TTL_DAYS.production);
const sql = statements(prod).join(';\n');

const table = (name: string) => {
  const match = new RegExp(
    `CREATE TABLE IF NOT EXISTS routly\\.${name} \\(([\\s\\S]*?)\\n\\)\\n`
  ).exec(`${sql};\n`);
  if (!match) throw new Error(`No ${name} table in ${baseline.name}`);
  return match[1];
};
const columns = (body: string) =>
  body
    .split('\n')
    .map((line) => /^\s*([a-z_]+)\s+(\S+)/.exec(line))
    .filter((m): m is RegExpExecArray => m !== null && m[1] !== 'INDEX')
    .map((m) => ({ name: m[1], type: m[2] }));

describe('ClickHouse migrations', () => {
  it('number migrations uniquely and in order', () => {
    const versions = listMigrations().map((m) => m.version);
    expect(versions[0]).toBe(1);
    expect(versions).toEqual([...versions].sort((a, b) => a - b));
    expect(new Set(versions).size).toBe(versions.length);
  });

  it('fill the retention in and leave no placeholder behind', () => {
    expect(prod).not.toContain('{{');
    expect(prod).toContain(`INTERVAL ${TTL_DAYS.production} DAY`);
    expect(render(readFileSync(baseline.file, 'utf8'), TTL_DAYS.dev)).toContain('INTERVAL 7 DAY');
  });

  it('keep production able to answer the longest period the app offers', () => {
    expect(TTL_DAYS.production).toBeGreaterThanOrEqual(90);
  });
});

describe('ClickHouse telemetry table', () => {
  it('partitions by day and drops whole parts when they expire', () => {
    expect(sql).toContain('PARTITION BY toYYYYMMDD(timestamp)');
    expect(sql).toContain('ttl_only_drop_parts = 1');
  });

  it('collapses a redelivered point and drops a retried batch at insert', () => {
    expect(sql).toContain('ENGINE = ReplacingMergeTree(ingested_at)');
    expect(sql).toContain('ORDER BY (ident, timestamp)');
    expect(sql).toMatch(/non_replicated_deduplication_window = \d+/);
  });

  it('stores an unreported measurement as NULL, not as zero', () => {
    const optional = columns(table('telemetry')).filter((c) =>
      [
        'altitude',
        'satellites',
        'hdop',
        'gsm_signal',
        'fuel_level',
        'mileage',
        'battery_voltage',
        'external_voltage',
      ].includes(c.name)
    );
    expect(optional).toHaveLength(8);
    for (const column of optional) expect(column.type).toMatch(/^Nullable\(/);
    expect(table('telemetry')).not.toMatch(/DEFAULT 0/);
  });

  it('skips parts that never saw a sensor', () => {
    expect(sql).toContain('INDEX sensor_keys mapKeys(sensors) TYPE bloom_filter');
  });
});

describe('ClickHouse latest position', () => {
  it('carries every column telemetry does, apart from the open sensors and arrival time', () => {
    const own = columns(table('latest_position')).map((c) => c.name);
    const expected = columns(table('telemetry'))
      .map((c) => c.name)
      .filter((name) => !['sensors', 'ingested_at'].includes(name));
    expect(own).toEqual(expected);
  });

  it('is versioned by message time, not arrival time', () => {
    expect(sql).toContain('ENGINE = ReplacingMergeTree(timestamp)');
    expect(sql).toContain('ORDER BY (ident)');
  });

  it('expires along with the points behind it, and is fed by a view', () => {
    const ttl = /TTL toDateTime\(timestamp\) \+ INTERVAL (\d+) DAY/g;
    expect([...sql.matchAll(ttl)].map((m) => m[1])).toEqual(['90', '90']);
    expect(sql).toContain('CREATE MATERIALIZED VIEW IF NOT EXISTS routly.mv_latest_position');
    expect(sql).toContain('TO routly.latest_position');
  });
});
