import { readFileSync } from 'node:fs';
import { listMigrations, render, statements, TTL_DAYS } from './clickhouseSchema.js';

/**
 * Apply the ClickHouse schema, and everything added to it since.
 *
 * Postgres has `prisma migrate deploy`; this is its counterpart for the other
 * store. Without it a schema change reached a running deployment only by
 * recreating the volume — ninety days of telemetry — or by an `ALTER TABLE`
 * typed into a production shell with nothing recording that it had happened.
 *
 * The client is passed in rather than built here so the decisions below can be
 * tested without a server: which versions are recorded, and so which are left to
 * apply. An empty server is not a special case: the first migration creates the
 * database.
 *
 * See deploy/docker/clickhouse/migrations/README.md for how a change is written.
 */

/**
 * The migrations name their objects `routly.*`, and nothing substitutes into
 * them. So this is the database the schema
 * lives in, whatever `CLICKHOUSE_DATABASE` points the application at — and the
 * mismatch between the two is worth saying out loud rather than discovering as
 * an empty fleet screen.
 */
export const SCHEMA_DATABASE = 'routly';

/** The slice of the ClickHouse client this needs, so a test can stand in for it. */
export interface MigrationClient {
  query(params: { query: string; format: 'JSONEachRow' }): Promise<{ json<T>(): Promise<T[]> }>;
  command(params: { query: string }): Promise<unknown>;
  insert(params: { table: string; values: unknown[]; format: 'JSONEachRow' }): Promise<unknown>;
}

export interface MigrateOptions {
  /** Report what would happen and change nothing. */
  statusOnly?: boolean;
  /** Raw points kept for a week rather than ninety days. */
  dev?: boolean;
  log?: (message: string) => void;
}

export interface MigrateResult {
  applied: string[];
  pending: string[];
}

async function exists(
  client: MigrationClient,
  kind: 'TABLE' | 'DATABASE',
  name: string
): Promise<boolean> {
  const result = await client.query({ query: `EXISTS ${kind} ${name}`, format: 'JSONEachRow' });
  const rows = await result.json<{ result: number }>();
  return rows[0]?.result === 1;
}

async function appliedVersions(client: MigrationClient): Promise<Set<number>> {
  if (!(await exists(client, 'TABLE', `${SCHEMA_DATABASE}.schema_migrations`))) return new Set();

  const result = await client.query({
    // FINAL: the table is a ReplacingMergeTree, so a re-recorded version exists
    // twice until the parts merge.
    query: `SELECT version FROM ${SCHEMA_DATABASE}.schema_migrations FINAL ORDER BY version`,
    format: 'JSONEachRow',
  });
  const rows = await result.json<{ version: number }>();
  return new Set(rows.map((row) => Number(row.version)));
}

async function run(client: MigrationClient, sql: string, label: string): Promise<void> {
  for (const statement of statements(sql)) {
    try {
      await client.command({ query: statement });
    } catch (error) {
      throw new Error(
        `${label}: \`${statement.split('\n')[0]}\` failed — ${(error as Error).message}`
      );
    }
  }
}

const MIGRATIONS_TABLE = `CREATE TABLE IF NOT EXISTS ${SCHEMA_DATABASE}.schema_migrations (
  version UInt32, name String, applied_at DateTime64(3) DEFAULT now64(3)
) ENGINE = ReplacingMergeTree(applied_at) ORDER BY (version)`;

export async function migrate(
  client: MigrationClient,
  { statusOnly = false, dev = false, log = console.log }: MigrateOptions = {}
): Promise<MigrateResult> {
  const migrations = listMigrations();
  const ttlDays = dev ? TTL_DAYS.dev : TTL_DAYS.production;

  if (!statusOnly) {
    await run(client, `CREATE DATABASE IF NOT EXISTS ${SCHEMA_DATABASE}`, 'create database');
    await run(client, MIGRATIONS_TABLE, 'schema_migrations');
  }

  const applied = await appliedVersions(client);
  const pending = migrations.filter((migration) => !applied.has(migration.version));

  if (!statusOnly) {
    for (const migration of pending) {
      log(`Applying ${migration.name}`);
      await run(client, render(readFileSync(migration.file, 'utf8'), ttlDays), migration.name);
      await client.insert({
        table: `${SCHEMA_DATABASE}.schema_migrations`,
        values: [{ version: migration.version, name: migration.name }],
        format: 'JSONEachRow',
      });
      applied.add(migration.version);
    }
  }

  return {
    applied: [...applied].sort((a, b) => a - b).map(String),
    pending: statusOnly ? pending.map((migration) => migration.name) : [],
  };
}
