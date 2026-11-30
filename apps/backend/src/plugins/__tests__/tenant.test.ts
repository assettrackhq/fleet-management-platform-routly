import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { FastifyReply, FastifyRequest } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  isAdminCheckBypassActive,
  requireAdmin,
  requireManager,
  requireManagerForWrites,
} from '../tenant.js';

const ORIGINAL_NODE_ENV = process.env.NODE_ENV;
const ORIGINAL_SKIP = process.env.SKIP_ADMIN_CHECK;

function restoreEnv(): void {
  if (ORIGINAL_NODE_ENV === undefined) delete process.env.NODE_ENV;
  else process.env.NODE_ENV = ORIGINAL_NODE_ENV;
  if (ORIGINAL_SKIP === undefined) delete process.env.SKIP_ADMIN_CHECK;
  else process.env.SKIP_ADMIN_CHECK = ORIGINAL_SKIP;
}

// A bare request with no user/role -> guards must reject unless the bypass is on.
const unauthRequest = {} as FastifyRequest;
const reply = {} as FastifyReply;

describe('isAdminCheckBypassActive (BUG #9 fail-closed)', () => {
  beforeEach(() => {
    process.env.SKIP_ADMIN_CHECK = 'true';
  });
  afterEach(restoreEnv);

  it('is active in explicit development', () => {
    process.env.NODE_ENV = 'development';
    expect(isAdminCheckBypassActive()).toBe(true);
  });

  it('is active in explicit test', () => {
    process.env.NODE_ENV = 'test';
    expect(isAdminCheckBypassActive()).toBe(true);
  });

  it('is INACTIVE on staging (regression: not "anything != production")', () => {
    process.env.NODE_ENV = 'staging';
    expect(isAdminCheckBypassActive()).toBe(false);
  });

  it('is INACTIVE when NODE_ENV is unset', () => {
    delete process.env.NODE_ENV;
    expect(isAdminCheckBypassActive()).toBe(false);
  });

  it('is INACTIVE in production', () => {
    process.env.NODE_ENV = 'production';
    expect(isAdminCheckBypassActive()).toBe(false);
  });

  it('is INACTIVE when the flag itself is not set, even in development', () => {
    delete process.env.SKIP_ADMIN_CHECK;
    process.env.NODE_ENV = 'development';
    expect(isAdminCheckBypassActive()).toBe(false);
  });
});

describe('requireAdmin / requireManager bypass wiring', () => {
  beforeEach(() => {
    process.env.SKIP_ADMIN_CHECK = 'true';
  });
  afterEach(restoreEnv);

  it('rejects unauthenticated requests when NODE_ENV is unset', async () => {
    delete process.env.NODE_ENV;
    await expect(requireAdmin(unauthRequest, reply)).rejects.toThrow();
    await expect(requireManager(unauthRequest, reply)).rejects.toThrow();
  });

  it('rejects unauthenticated requests on staging', async () => {
    process.env.NODE_ENV = 'staging';
    await expect(requireAdmin(unauthRequest, reply)).rejects.toThrow();
    await expect(requireManager(unauthRequest, reply)).rejects.toThrow();
  });

  it('still bypasses in explicit test/development (tests rely on this)', async () => {
    process.env.NODE_ENV = 'test';
    await expect(requireAdmin(unauthRequest, reply)).resolves.toBeUndefined();
    await expect(requireManager(unauthRequest, reply)).resolves.toBeUndefined();

    process.env.NODE_ENV = 'development';
    await expect(requireAdmin(unauthRequest, reply)).resolves.toBeUndefined();
    await expect(requireManager(unauthRequest, reply)).resolves.toBeUndefined();
  });
});

/**
 * The audit finding this exists to keep fixed.
 *
 * Creating a vehicle, a driver, a zone, a zone group or a group asked only for
 * `requireTenant` — for the caller to be signed in and belong to an
 * organisation. A user deliberately restricted to two vehicles could add a
 * third to the fleet, or delete every zone in it. Reading was never the
 * problem, and taking reading away from ordinary users would break the app, so
 * the guard turns on the method rather than the route.
 */
describe('requireManagerForWrites', () => {
  const as = (role?: string, method = 'GET') =>
    ({ role, method, user: undefined }) as unknown as FastifyRequest;

  beforeEach(() => {
    process.env.NODE_ENV = 'production';
    delete process.env.SKIP_ADMIN_CHECK;
  });
  afterEach(restoreEnv);

  it('lets an ordinary user read', async () => {
    await expect(requireManagerForWrites(as('USER', 'GET'), reply)).resolves.toBeUndefined();
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('stops an ordinary user at %s', async (method) => {
    await expect(requireManagerForWrites(as('USER', method), reply)).rejects.toThrow();
  });

  it.each(['MANAGER', 'ADMIN', 'SUPER_ADMIN'])('lets %s write', async (role) => {
    await expect(requireManagerForWrites(as(role, 'POST'), reply)).resolves.toBeUndefined();
  });

  it('rejects a write from nobody at all', async () => {
    await expect(
      requireManagerForWrites({ method: 'DELETE' } as FastifyRequest, reply)
    ).rejects.toThrow();
  });

  it('leaves HEAD alone, which is a read by another name', async () => {
    await expect(requireManagerForWrites(as('USER', 'HEAD'), reply)).resolves.toBeUndefined();
  });
});

/**
 * A guard nobody registered is not a guard.
 *
 * The function above can be perfect and the fleet still open: what went wrong
 * originally was not the check but its absence from the routers. These read the
 * source because that is where the mistake lives — a new fleet router, or a
 * hook quietly dropped in a refactor, and nothing else would notice.
 */
describe('the fleet routers register the write guard', () => {
  // `__dirname` is not defined under ESM, which is what this file is compiled
  // as — the require() version worked only because the transform provided one.
  const here = dirname(fileURLToPath(import.meta.url));
  const read = (path: string) => readFileSync(resolve(here, '../../routes', path), 'utf8');

  it.each(['vehicles/index.ts', 'drivers/index.ts', 'geofences/index.ts', 'groups/index.ts'])(
    '%s',
    (router) => {
      expect(read(router)).toContain('requireManagerForWrites');
    }
  );

  /**
   * Handing out access decides what everyone else can see, so it sits with an
   * administrator. Reading who holds what stays with a manager.
   */
  it('grants are given and taken by an administrator, not a manager', () => {
    // The reads and the writes live in grants/reads.ts and grants/writes.ts;
    // grants/index.ts itself is only the barrel that registers both.
    const source =
      read('admin/grants/reads.ts') +
      read('admin/grants/writes.ts') +
      read('admin/grants/index.ts');
    expect(source.match(/preHandler: \[requireAdmin\]/g)).toHaveLength(4);
    expect(source.match(/preHandler: \[requireManager\]/g)).toHaveLength(2);
  });
});
