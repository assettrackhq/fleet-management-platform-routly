import { describe, expect, it } from 'vitest';
import { isPruningEnabled, RETENTION_RULES } from '../retention.js';

/**
 * Nothing in Postgres was ever removed. Events, trips, notifications, webhook
 * deliveries and the audit trail grew with every journey the fleet made, and no
 * screen said so.
 *
 * The part worth locking down is not the windows — those are policy and will be
 * argued over — but that the two tables every report is computed from are not
 * on the list, and that switching deletion on takes a deliberate act.
 */

describe('retention rules', () => {
  it('never expires what the reports are built from', () => {
    const kept = RETENTION_RULES.filter((rule) => rule.days === null).map((rule) => rule.table);
    expect(kept).toContain('Event');
    expect(kept).toContain('Activity');
  });

  it('gives an audit trail long enough for a quarterly review', () => {
    const audit = RETENTION_RULES.find((rule) => rule.table === 'AuditLog');
    expect(audit?.days).toBeGreaterThanOrEqual(90);
  });

  it('says why for every window, because the screen shows it', () => {
    for (const rule of RETENTION_RULES) {
      expect(rule.reason.length, rule.table).toBeGreaterThan(20);
    }
  });

  it('names each table once', () => {
    const names = RETENTION_RULES.map((rule) => rule.table);
    expect(new Set(names).size).toBe(names.length);
  });

  /**
   * The delegate used to live in a lookup table beside the rules, and the two
   * drifted: `MaintenanceRecord` and `DeviceCommand` were given rules and no
   * entry, so `delegateFor` returned `undefined` and the retention screen
   * answered 500 for every caller. The delegate is now a field on the rule, so
   * a missing one does not compile; this pins the other half — that it is the
   * model the rule names, not a neighbouring one.
   */
  it('points every rule at the model it names', () => {
    for (const rule of RETENTION_RULES) {
      let accessed: string | undefined;
      const probe = new Proxy(
        {},
        {
          get: (_target, key) => {
            accessed = String(key);
            return {};
          },
        }
      );

      rule.delegate(probe as never);

      const expected = rule.table[0].toLowerCase() + rule.table.slice(1);
      expect(accessed, rule.table).toBe(expected);
    }
  });

  it('keeps the telemetry window in step with the ClickHouse TTL', () => {
    // The two telemetry backends are meant to answer the same questions over
    // the same history. ClickHouse enforces its half as a TTL in
    // deploy/docker/clickhouse/migrations/0001_baseline.sql, which its own test pins at ninety days.
    expect(RETENTION_RULES.find((rule) => rule.table === 'Telemetry')?.days).toBe(90);
  });
});

describe('switching deletion on', () => {
  it('is off unless the server says otherwise', () => {
    // Deleting a customer's history is not a default anybody should inherit by
    // upgrading, so anything other than an explicit "true" means no.
    const original = process.env.RETENTION_ENABLED;
    try {
      delete process.env.RETENTION_ENABLED;
      expect(isPruningEnabled()).toBe(false);

      process.env.RETENTION_ENABLED = '1';
      expect(isPruningEnabled()).toBe(false);

      process.env.RETENTION_ENABLED = 'yes';
      expect(isPruningEnabled()).toBe(false);

      process.env.RETENTION_ENABLED = 'true';
      expect(isPruningEnabled()).toBe(true);
    } finally {
      if (original === undefined) delete process.env.RETENTION_ENABLED;
      else process.env.RETENTION_ENABLED = original;
    }
  });
});
