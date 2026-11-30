import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The indexes Prisma does not carry, and whether they are still there.
 *
 * `schema.prisma` is checked against the migrations by CI (`prisma migrate
 * diff`), which covers everything Prisma can express. These four cannot be
 * expressed — Prisma has no syntax for a `WHERE` on an index — so they live in
 * raw SQL, outside that check, and three of them are unique constraints doing
 * real work.
 *
 * Which is how the one raw index Prisma *could* express disappeared:
 * `Activity_metrics_idx` (GIN, `jsonb_path_ops`) was created in
 * `20260826220000_interval_engine` and read as drift by the next `migrate dev`,
 * which generated a `DROP INDEX` for it in `20260827100000_sensor_mappings`. The
 * partial index written beside it survived only because Prisma cannot see it.
 * Nothing flagged it, and the comment promising the index outlived it.
 *
 * This replays the migrations and asks what is left standing.
 */

const MIGRATIONS_DIR = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../prisma/migrations'
);

/** Every raw index that must exist after the last migration has run. */
const MUST_SURVIVE: Record<string, string> = {
  analysis_profile_kind_system_key: 'one SYSTEM profile per kind',
  sensor_mapping_system_tracker_type_key: 'one system mapping per tracker type',
  activity_open_idx: 'the open-interval lookup the fleet screen runs',
};

/** Index names in the order the migrations create and drop them. */
function replayIndexes(): Set<string> {
  const live = new Set<string>();

  const directories = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();

  for (const directory of directories) {
    let sql: string;
    try {
      sql = readFileSync(path.join(MIGRATIONS_DIR, directory, 'migration.sql'), 'utf8');
    } catch {
      continue;
    }

    const statements = sql
      .split('\n')
      .filter((line) => !line.trimStart().startsWith('--'))
      .join('\n');

    for (const match of statements.matchAll(
      /CREATE\s+(?:UNIQUE\s+)?INDEX\s+(?:IF NOT EXISTS\s+)?"([^"]+)"/gi
    )) {
      live.add(match[1]);
    }
    for (const match of statements.matchAll(/DROP\s+INDEX\s+(?:IF EXISTS\s+)?"([^"]+)"/gi)) {
      live.delete(match[1]);
    }
  }

  return live;
}

describe('SQL-only indexes', () => {
  const live = replayIndexes();

  for (const [name, why] of Object.entries(MUST_SURVIVE)) {
    it(`still has ${name} — ${why}`, () => {
      expect(live.has(name)).toBe(true);
    });
  }

  it('finds the migrations at all', () => {
    // A path that stops resolving would make every assertion above vacuous.
    expect(live.size).toBeGreaterThan(20);
  });
});
