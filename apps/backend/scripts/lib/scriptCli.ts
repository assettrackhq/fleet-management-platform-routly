/**
 * Flags and tenant selection, shared by the operational scripts.
 *
 * Every script here talks to a production database, and none may decide what to
 * touch by reading the whole `Vehicle` table: with no organisation
 * filter, a fleet belonging to one customer could be renamed on behalf of
 * another. Passing the tenant is not optional, and the one way to pass
 * it lives here so that `--org` means the same thing in each script.
 *
 * The other half is `--apply`. A script that writes on its first invocation has
 * no safe way to be read, and these are read far more often than they are run.
 * Dry run is the default everywhere; the flag is what turns an inspection into
 * a write.
 */

/** `--flag` anywhere in the arguments. */
export function hasFlag(argv: string[], name: string): boolean {
  return argv.includes(`--${name}`);
}

/** `--flag=value`, or undefined when the flag is absent. */
export function flagValue(argv: string[], name: string): string | undefined {
  const prefix = `--${name}=`;
  const found = argv.find((arg) => arg.startsWith(prefix));
  return found?.slice(prefix.length) || undefined;
}

/**
 * A count of things, from a flag.
 *
 * `Number(undefined)` is NaN and `Number('')` is 0, and both would reach a
 * ClickHouse query as `INTERVAL NaN DAY` — a syntax error a hundred lines away
 * from the typo that caused it. This rejects the argument where it is written.
 */
export function positiveInteger(raw: string | undefined, fallback: number, label: string): number {
  if (raw === undefined) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value <= 0) {
    throw new Error(`${label} must be a positive whole number, got "${raw}".`);
  }
  return value;
}

export interface OrganizationRow {
  id: string;
  slug: string;
  name: string;
}

/**
 * The part of the Prisma client this module needs.
 *
 * Structural, so the tests can hand it three rows instead of a database, and so
 * this file does not import a generated client it would only use for a type.
 */
export interface OrganizationSource {
  organization: {
    findMany(args: {
      select: { id: true; slug: true; name: true };
      orderBy: { slug: 'asc' };
    }): Promise<OrganizationRow[]>;
  };
}

function describe(organizations: OrganizationRow[]): string {
  return organizations.map((org) => `  ${org.slug}  (${org.name})`).join('\n');
}

/**
 * The organisation a script should act on.
 *
 * With `--org=<slug|id>`, that one. Without it, the only organisation there is
 * — which keeps a single-tenant install from having to name itself, and refuses
 * to guess the moment a second tenant exists. The error carries the list,
 * because the previous version of this check told the operator to "pass the
 * right one explicitly" without saying how or which ones there were.
 */
export async function resolveOrganization(
  source: OrganizationSource,
  selector: string | undefined
): Promise<OrganizationRow> {
  const organizations = await source.organization.findMany({
    select: { id: true, slug: true, name: true },
    orderBy: { slug: 'asc' },
  });

  if (organizations.length === 0) {
    throw new Error('There are no organizations in this database. Create one first.');
  }

  if (selector) {
    const match = organizations.find((org) => org.slug === selector || org.id === selector);
    if (!match) {
      throw new Error(
        `No organization matches "${selector}". This database has:\n${describe(organizations)}`
      );
    }
    return match;
  }

  if (organizations.length === 1) return organizations[0];

  throw new Error(
    `This database has ${organizations.length} organizations, so the one to act on has to be named:\n` +
      `${describe(organizations)}\n` +
      'Re-run with --org=<slug>.'
  );
}
