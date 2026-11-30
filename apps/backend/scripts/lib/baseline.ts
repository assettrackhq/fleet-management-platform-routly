import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const BACKEND = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const BASELINE_NAME = '00000000000000_baseline';
export const MIGRATIONS_DIR = path.join(BACKEND, 'prisma/migrations');
export const BASELINE_FILE = path.join(MIGRATIONS_DIR, BASELINE_NAME, 'migration.sql');
const SQL_DIR = path.join(BACKEND, 'prisma/sql');

function sqlFiles(suffix: (name: string) => boolean): string[] {
  return readdirSync(SQL_DIR)
    .filter((name) => name.endsWith('.sql') && suffix(name))
    .sort()
    .map((name) => readFileSync(path.join(SQL_DIR, name), 'utf8').trimEnd());
}

/**
 * The tables Prisma cannot declare as partitioned, and the column each is
 * ranged on. `prisma/schema.prisma` gives them the composite keys PostgreSQL
 * requires; the `PARTITION BY` clause is added to the generated statement here,
 * and `prisma/sql/040_partitions.sql` creates the default partitions.
 */
export const PARTITIONED_TABLES: Record<string, string> = {
  event: 'timestamp',
  audit_log: 'created_at',
  notification: 'created_at',
  telemetry: 'timestamp',
};

function partitionTables(sql: string): string {
  return Object.entries(PARTITIONED_TABLES).reduce((out, [table, column]) => {
    const pattern = new RegExp(`(CREATE TABLE "${table}" \\(\n[\\s\\S]*?\n\\))(;\n)`);
    if (!pattern.test(out)) throw new Error(`No CREATE TABLE "${table}" to partition`);
    return out.replace(pattern, `$1 PARTITION BY RANGE ("${column}")$2`);
  }, sql);
}

/**
 * The baseline migration as `db:baseline` writes it: `*.pre.sql` files (the
 * extensions the generated indexes need), then what Prisma generates for the
 * whole schema from an empty database, then the remaining `prisma/sql/*.sql`
 * files in name order. Needs no database.
 */
export function buildBaseline(): string {
  const generated = execFileSync(
    'npx',
    [
      'prisma',
      'migrate',
      'diff',
      '--from-empty',
      '--to-schema',
      'prisma/schema.prisma',
      '--script',
    ],
    { cwd: BACKEND, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }
  );
  const pre = sqlFiles((name) => name.endsWith('.pre.sql'));
  const post = sqlFiles((name) => !name.endsWith('.pre.sql'));
  return `${[...pre, partitionTables(generated.trimEnd()), ...post].join('\n\n')}\n`;
}

export function committedBaseline(): string {
  return readFileSync(BASELINE_FILE, 'utf8');
}

export function otherMigrationFolders(): string[] {
  return readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory() && entry.name !== BASELINE_NAME)
    .map((entry) => entry.name);
}
