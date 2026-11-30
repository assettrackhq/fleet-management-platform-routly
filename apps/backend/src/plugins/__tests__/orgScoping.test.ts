import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyRequest } from 'fastify';
import { describe, expect, it } from 'vitest';
import { AppError } from '../errorHandler.js';
import { requireOrganizationId } from '../tenant.js';

/**
 * How a route handler gets the organisation it scopes by.
 *
 * Prisma drops an `undefined` field from a filter, so `where: { organizationId }`
 * holding nothing does not match nothing — it matches every tenant. The route
 * handlers used to read the id with `getOrganizationId`, which is typed
 * `string | undefined`, and several spelled the filter
 * `...(organizationId ? { organizationId } : {})`, which says the same thing out
 * loud. Neither leaked: `plugins/auth.ts` answers 401 to a signed-in user with
 * no organisation, so the value was always there.
 *
 * That is the problem this guards. The safety lived two files away, in a hook
 * nothing in these handlers mentions, and every copy of the pattern was one
 * paste away from a handler where the hook does not run. `requireOrganizationId`
 * throws the same 401 one layer earlier and hands back a `string`.
 */

const ROUTES_DIR = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', 'routes');

function routeSources(dir: string): { path: string; source: string }[] {
  const out: { path: string; source: string }[] = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__') continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) out.push(...routeSources(full));
    else if (entry.name.endsWith('.ts'))
      out.push({ path: full, source: readFileSync(full, 'utf8') });
  }
  return out;
}

describe('requireOrganizationId', () => {
  it('returns the organisation on the request', () => {
    expect(requireOrganizationId({ organizationId: 'org_1' } as FastifyRequest)).toBe('org_1');
  });

  it('is a 401 when there is none, rather than an unscoped query', () => {
    let thrown: unknown;
    try {
      requireOrganizationId({} as FastifyRequest);
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBeInstanceOf(AppError);
    expect((thrown as AppError).statusCode).toBe(401);
  });
});

describe('route handlers', () => {
  const sources = routeSources(ROUTES_DIR);

  it('reads a fair number of files, so a silent miss is visible', () => {
    expect(sources.length).toBeGreaterThan(100);
  });

  it('never take the organisation from the request as possibly-undefined', () => {
    const offenders = sources
      .filter(({ source }) => source.includes('getOrganizationId(request)'))
      .map(({ path }) => relative(ROUTES_DIR, path));
    expect(offenders).toEqual([]);
  });

  it('never drop the organisation clause when the id is missing', () => {
    // `...(organizationId ? { organizationId } : {})` and its relatives: the
    // spelling that reads like a guard and is the opposite of one.
    const pattern = /\.\.\.\(\s*organizationId\s*\?/;
    const offenders = sources
      .filter(({ source }) => pattern.test(source))
      .map(({ path }) => relative(ROUTES_DIR, path));
    expect(offenders).toEqual([]);
  });
});
