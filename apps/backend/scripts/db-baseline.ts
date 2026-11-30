import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import {
  BASELINE_FILE,
  buildBaseline,
  MIGRATIONS_DIR,
  otherMigrationFolders,
} from './lib/baseline.js';

/**
 * Regenerates the one Postgres migration until the first release:
 *
 *   pnpm --filter @routly/backend db:baseline
 *
 * `prisma/schema.prisma` plus `prisma/sql/*.sql` is the source; the baseline is
 * output. Any other migration folder is deleted. See
 * `docs/self-hosting/database-migrations.md`.
 */
mkdirSync(path.dirname(BASELINE_FILE), { recursive: true });
writeFileSync(BASELINE_FILE, buildBaseline());
for (const name of otherMigrationFolders()) {
  rmSync(path.join(MIGRATIONS_DIR, name), { recursive: true });
  console.log(`removed prisma/migrations/${name}`);
}
console.log(`wrote ${path.relative(process.cwd(), BASELINE_FILE)}`);
