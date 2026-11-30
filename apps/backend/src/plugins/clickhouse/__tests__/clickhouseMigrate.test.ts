import { describe, expect, it } from 'vitest';
import { type MigrationClient, migrate } from '../../../../scripts/lib/clickhouseMigrate.js';
import { listMigrations } from '../../../../scripts/lib/clickhouseSchema.js';

/**
 * A ClickHouse that answers `EXISTS` from a set and remembers what it was told.
 *
 * The point of these tests is the decision, not the SQL: a fresh server must be
 * bootstrapped exactly once, a server created from a baseline must not replay
 * the changes that baseline already contains, and a second run must do nothing.
 */
function fakeClient(present: Set<string> = new Set()) {
  const commands: string[] = [];
  const recorded: { version: number; name: string }[] = [];

  const client: MigrationClient = {
    async query({ query }) {
      const exists = /^EXISTS (?:TABLE|DATABASE) (\S+)$/.exec(query);
      if (exists) {
        return {
          async json<T>() {
            return [{ result: present.has(exists[1]) ? 1 : 0 }] as T[];
          },
        };
      }
      if (query.includes('FROM routly.schema_migrations')) {
        return {
          async json<T>() {
            return recorded.map((row) => ({ version: row.version })) as T[];
          },
        };
      }
      throw new Error(`unexpected query: ${query}`);
    },
    async command({ query }) {
      commands.push(query);
      // Creating a table is what makes the next EXISTS answer yes.
      const created = /CREATE (?:TABLE|MATERIALIZED VIEW|DATABASE) IF NOT EXISTS (\S+)/.exec(query);
      if (created) present.add(created[1]);
      return undefined;
    },
    async insert({ values }) {
      recorded.push(...(values as { version: number; name: string }[]));
      return undefined;
    },
  };

  return { client, commands, recorded, present };
}

describe('ClickHouse migrate', () => {
  it('builds an empty server from migrations alone', async () => {
    const { client, commands, present } = fakeClient();

    const result = await migrate(client, { log: () => {} });

    expect(present.has('routly.telemetry')).toBe(true);
    expect(present.has('routly.latest_position')).toBe(true);
    expect(commands[0]).toBe('CREATE DATABASE IF NOT EXISTS routly');
    expect(commands.join('\n')).toContain('INTERVAL 90 DAY');
    expect(result.applied).toEqual(listMigrations().map((m) => String(m.version)));
    expect(result.pending).toEqual([]);
  });

  it('keeps raw points a week in development', async () => {
    const { client, commands } = fakeClient();

    await migrate(client, { dev: true, log: () => {} });

    expect(commands.join('\n')).toContain('INTERVAL 7 DAY');
    expect(commands.join('\n')).not.toContain('INTERVAL 90 DAY');
  });

  it('records each migration it applies', async () => {
    const { client, recorded } = fakeClient();

    await migrate(client, { log: () => {} });

    expect(recorded.map((row) => row.version)).toEqual(listMigrations().map((m) => m.version));
  });

  it('applies nothing the second time', async () => {
    const shared = fakeClient();
    await migrate(shared.client, { log: () => {} });
    const afterFirst = shared.commands.length;

    await migrate(shared.client, { log: () => {} });

    // The database and migrations-table statements are idempotent and repeat.
    expect(shared.commands.length - afterFirst).toBe(2);
    expect(shared.recorded).toHaveLength(listMigrations().length);
  });

  it('only reports in status mode', async () => {
    const { client, commands, recorded } = fakeClient();

    const result = await migrate(client, { statusOnly: true, log: () => {} });

    expect(commands).toEqual([]);
    expect(recorded).toEqual([]);
    expect(result.pending).toEqual(listMigrations().map((m) => m.name));
  });
});
