import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Two cross-tenant holes found by auditing every Prisma call against a
 * tenant-owned model, pinned so they cannot come back.
 *
 * Both were the same mistake in different clothes: an id arrives from the
 * caller, and the query trusts it because the caller is authenticated.
 * `requireTenant` proves someone belongs to *an* organisation; it says nothing
 * about whose row they just named.
 *
 * Asserted against the source rather than against a live database. These are
 * shapes — "this query carries an organisation filter" — and a behavioural test
 * would need two seeded tenants and a running Postgres, which is a different
 * kind of test than this file is trying to be. It is a guard against the
 * filters being deleted, not a proof that they work.
 */

const here = dirname(fileURLToPath(import.meta.url));
const src = (path: string) => readFileSync(join(here, '../../../', path), 'utf8');

/** Strip comments, so prose describing the old bug cannot satisfy an assertion. */
const code = (path: string) =>
  src(path)
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/^\s*\/\/.*$/gm, '');

describe('bulk trip classification stays inside the tenant', () => {
  const classify = code('routes/trips/export/classify.ts');
  const queries = code('services/trips/classify.ts');

  it('scopes the lookup by the caller organisation', () => {
    // Was `where: { id: { in: tripIds } }` — every trip in the database.
    expect(queries).toContain('Vehicle: { organizationId }');
  });

  it('scopes the write as well as the lookup', () => {
    const updateCall = queries.slice(queries.indexOf('updateMany'));
    expect(updateCall).toContain('organizationId');
  });

  it('checks the caller may reach each vehicle, not only the organisation', () => {
    // A grant-restricted USER is inside the right tenant and still must not
    // reclassify a vehicle nobody granted them.
    expect(classify).toContain('resolveVehicleScope');
  });

  it('does not distinguish "another tenant owns it" from "does not exist"', () => {
    // Two different messages would let a caller enumerate other organisations.
    const messages = classify.match(/badRequest\('([^']+)'\)/g) ?? [];
    expect(messages.length).toBeGreaterThanOrEqual(2);
    expect(new Set(messages).size).toBe(1);
  });
});

describe('a vehicle cannot borrow another tenant driver or group', () => {
  for (const file of ['routes/vehicles/crud/create.ts', 'routes/vehicles/crud/update.ts']) {
    describe(file, () => {
      const source = code(file);

      it('scopes the driver lookup', () => {
        const block = source.slice(source.indexOf('assertDriverAndGroupInOrganization('));
        const call = block.slice(0, block.indexOf(';'));
        expect(call).toContain('organizationId');
      });

      it('scopes the group lookup', () => {
        const block = source.slice(source.indexOf('data.groupId'));
        const call = block.slice(0, block.indexOf('badRequest'));
        expect(call).toContain('organizationId');
      });

      it('uses findFirst, since findUnique cannot take a second filter', () => {
        // `findUnique({ where: { id, organizationId } })` does not compile —
        // reaching for it is how the filter gets dropped again.
        expect(source).not.toMatch(/driver\.findUnique/);
        expect(source).not.toMatch(/group\.findUnique/);
      });
    });
  }
});
