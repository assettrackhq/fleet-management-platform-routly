import { describe, expect, it } from 'vitest';
import {
  buildBaseline,
  committedBaseline,
  otherMigrationFolders,
} from '../../scripts/lib/baseline.js';

/**
 * Until the first release there is one Postgres migration, generated from
 * `prisma/schema.prisma` and `prisma/sql/*.sql`. Editing either without running
 * `pnpm --filter @routly/backend db:baseline` leaves a baseline that no longer
 * matches the schema; this is the check that says so. It needs no database.
 */
describe('Postgres baseline migration', () => {
  it('is what db:baseline would generate', () => {
    expect(
      committedBaseline() === buildBaseline(),
      'run: pnpm --filter @routly/backend db:baseline'
    ).toBe(true);
  }, 60_000);

  it('is the only migration', () => {
    expect(otherMigrationFolders()).toEqual([]);
  });
});
