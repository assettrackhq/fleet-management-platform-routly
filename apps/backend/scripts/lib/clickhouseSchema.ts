import { existsSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * Where the ClickHouse schema lives, and how to read it.
 *
 * Shared by the migration runner and its tests, so "what counts as a migration
 * file" is decided once. Everything here
 * is filesystem reading — no client, no connection — which is what lets the
 * test use it.
 */

/**
 * Walked up to rather than counted out in `..` segments, because this module is
 * read from `src/` by tsx and vitest and from `dist/` by anything compiled, and
 * the two sit at different depths.
 */
function findSchemaDir(): string {
  let dir = path.dirname(fileURLToPath(import.meta.url));

  for (let up = 0; up < 8; up += 1) {
    // deploy/docker/clickhouse in a checkout, docker/clickhouse in the image.
    for (const candidate of [
      path.join(dir, 'deploy', 'docker', 'clickhouse'),
      path.join(dir, 'docker', 'clickhouse'),
    ]) {
      if (existsSync(candidate)) return candidate;
    }
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }

  throw new Error(`Could not find docker/clickhouse above ${fileURLToPath(import.meta.url)}`);
}

export const SCHEMA_DIR = findSchemaDir();

const MIGRATIONS_DIR = path.join(SCHEMA_DIR, 'migrations');

/** `0003_add_can_channels.sql` → version 3. Anything else is not a migration. */
const MIGRATION_FILE = /^(\d{4})_[a-z0-9_]+\.sql$/;

export interface Migration {
  version: number;
  name: string;
  file: string;
}

export function listMigrations(): Migration[] {
  let entries: string[];
  try {
    entries = readdirSync(MIGRATIONS_DIR);
  } catch {
    return [];
  }

  const migrations = entries
    .map((entry) => ({ entry, match: MIGRATION_FILE.exec(entry) }))
    .filter((row): row is { entry: string; match: RegExpExecArray } => row.match !== null)
    .map(({ entry, match }) => ({
      version: Number(match[1]),
      name: entry.replace(/\.sql$/, ''),
      file: path.join(MIGRATIONS_DIR, entry),
    }))
    .sort((a, b) => a.version - b.version);

  // Two files claiming the same number would apply in filesystem order and
  // record one version, so the second would be silently skipped for ever.
  const seen = new Set<number>();
  for (const migration of migrations) {
    if (seen.has(migration.version)) {
      throw new Error(`Two ClickHouse migrations share version ${migration.version}`);
    }
    seen.add(migration.version);
  }

  return migrations;
}

/** Raw-point retention: ninety days, the longest window the product offers; a week in development. */
export const TTL_DAYS = { production: 90, dev: 7 } as const;

/** Fills a migration's `{{TTL_DAYS}}`, the one thing that differs between environments. */
export function render(sql: string, ttlDays: number): string {
  return sql.replaceAll('{{TTL_DAYS}}', String(ttlDays));
}

/**
 * Statements, in order.
 *
 * Comments go first so a `;` inside one cannot end a statement, then a plain
 * split: these are files we write, and the README says not to put a semicolon
 * in a string literal.
 */
export function statements(sql: string): string[] {
  return sql
    .split('\n')
    .filter((line) => !line.trimStart().startsWith('--'))
    .join('\n')
    .split(';')
    .map((statement) => statement.trim())
    .filter(Boolean);
}
