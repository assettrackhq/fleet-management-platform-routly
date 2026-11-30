import { describe, expect, it } from 'vitest';
import {
  flagValue,
  hasFlag,
  type OrganizationRow,
  type OrganizationSource,
  positiveInteger,
  resolveOrganization,
} from '../../scripts/lib/scriptCli.js';

/**
 * The operational scripts had no tests at all, which is how
 * `cleanup-vehicles.ts` kept a `where` clause naming a field the schema had
 * renamed: nothing ran it and the type checker does not see a stray key inside
 * a Prisma `where`. These cover the shared part — the flags that decide whether
 * a script writes, and the tenant it writes to — because that is the part whose
 * failure is silent rather than loud.
 *
 * Tests live under `src/` because that is what `vitest.config.ts` collects, the
 * same arrangement the ClickHouse migration helpers use.
 */

function source(organizations: OrganizationRow[]): OrganizationSource {
  return { organization: { findMany: async () => organizations } };
}

const ACME = { id: 'org_1', slug: 'acme', name: 'Acme Haulage' };
const BETA = { id: 'org_2', slug: 'beta', name: 'Beta Logistics' };

describe('flags', () => {
  it('finds a bare flag anywhere in the arguments', () => {
    expect(hasFlag(['node', 'script.ts', '--apply'], 'apply')).toBe(true);
    expect(hasFlag(['node', 'script.ts'], 'apply')).toBe(false);
    // Not a prefix match: `--applying` is a different flag.
    expect(hasFlag(['--applying'], 'apply')).toBe(false);
  });

  it('reads a value flag and treats an empty one as absent', () => {
    expect(flagValue(['--org=acme'], 'org')).toBe('acme');
    expect(flagValue(['--org='], 'org')).toBeUndefined();
    expect(flagValue([], 'org')).toBeUndefined();
  });
});

describe('positiveInteger', () => {
  it('falls back when the flag is absent', () => {
    expect(positiveInteger(undefined, 30, '--days')).toBe(30);
  });

  it('accepts a whole number', () => {
    expect(positiveInteger('7', 30, '--days')).toBe(7);
  });

  it.each(['abc', '', '0', '-1', '1.5', 'Infinity'])('rejects %o', (raw) => {
    expect(() => positiveInteger(raw, 30, '--days')).toThrow(/positive whole number/);
  });
});

describe('resolveOrganization', () => {
  it('returns the only organization when none is named', async () => {
    await expect(resolveOrganization(source([ACME]), undefined)).resolves.toEqual(ACME);
  });

  it('matches on slug or id', async () => {
    await expect(resolveOrganization(source([ACME, BETA]), 'beta')).resolves.toEqual(BETA);
    await expect(resolveOrganization(source([ACME, BETA]), 'org_1')).resolves.toEqual(ACME);
  });

  it('refuses to guess between tenants and lists them', async () => {
    await expect(resolveOrganization(source([ACME, BETA]), undefined)).rejects.toThrow(
      /2 organizations[\s\S]*acme[\s\S]*beta[\s\S]*--org=/
    );
  });

  it('names what exists when the selector matches nothing', async () => {
    await expect(resolveOrganization(source([ACME]), 'gamma')).rejects.toThrow(
      /No organization matches "gamma"[\s\S]*acme/
    );
  });

  it('says so when the database is empty', async () => {
    await expect(resolveOrganization(source([]), undefined)).rejects.toThrow(/no organizations/);
  });
});
