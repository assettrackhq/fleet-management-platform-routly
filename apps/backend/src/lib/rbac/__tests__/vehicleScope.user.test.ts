import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveVehicleScope } from '../vehicleScope.js';
import { makeCtx, sorted } from './vehicleScope.fixtures.js';

afterEach(() => vi.unstubAllEnvs());

describe('resolveVehicleScope: unrestricted roles', () => {
  for (const role of ['SUPER_ADMIN', 'ADMIN', 'MANAGER']) {
    describe(role, () => {
      it('is not narrowed by a grant, with nothing named', async () => {
        const { fastify, request } = makeCtx({ role });
        await expect(resolveVehicleScope(fastify, request)).resolves.toEqual({ kind: 'all' });
        await expect(resolveVehicleScope(fastify, request, { vehicleIds: [] })).resolves.toEqual({
          kind: 'all',
        });
      });

      it('keeps named vehicles of its own organisation', async () => {
        const { fastify, request } = makeCtx({ role });
        const scope = await resolveVehicleScope(fastify, request, { vehicleIds: ['v3', 'v1'] });
        expect(sorted(scope)).toEqual({ kind: 'ids', ids: ['v1', 'v3'] });
      });

      it('drops a vehicle of another organisation, so a foreign id answers nothing', async () => {
        const { fastify, request } = makeCtx({ role });
        await expect(
          resolveVehicleScope(fastify, request, { vehicleIds: ['v9'] })
        ).resolves.toEqual({ kind: 'none' });
        const mixed = await resolveVehicleScope(fastify, request, { vehicleIds: ['v1', 'v9'] });
        expect(mixed).toEqual({ kind: 'ids', ids: ['v1'] });
      });

      it('expands a named group to its subtree', async () => {
        const { fastify, request } = makeCtx({ role });
        const scope = await resolveVehicleScope(fastify, request, { groupIds: ['g-root'] });
        expect(sorted(scope)).toEqual({ kind: 'ids', ids: ['v1', 'v2', 'v5'] });
      });

      it("does not reach into another organisation's group", async () => {
        const { fastify, request } = makeCtx({ role });
        await expect(
          resolveVehicleScope(fastify, request, { groupIds: ['g-foreign'] })
        ).resolves.toEqual({ kind: 'none' });
      });
    });
  }

  it('stays unrestricted whatever the migration hatch says', async () => {
    vi.stubEnv('RBAC_UNGRANTED_USER_ACCESS', 'organization');
    const { fastify, request } = makeCtx({ role: 'MANAGER' });
    await expect(resolveVehicleScope(fastify, request)).resolves.toEqual({ kind: 'all' });
  });
});

describe('resolveVehicleScope: a plain USER', () => {
  it('holding no grant sees nothing — access is given, not assumed', async () => {
    // This returned `{ kind: 'all' }` for years. Every account created and left
    // unconfigured saw the whole fleet, and it looked like working software.
    const { fastify, request } = makeCtx({ role: 'USER' });
    await expect(resolveVehicleScope(fastify, request)).resolves.toEqual({ kind: 'none' });
    await expect(resolveVehicleScope(fastify, request, { vehicleIds: ['v1'] })).resolves.toEqual({
      kind: 'none',
    });
  });

  it('honours the migration hatch only for its exact value', async () => {
    vi.stubEnv('RBAC_UNGRANTED_USER_ACCESS', 'organization');
    const { fastify, request } = makeCtx({ role: 'USER' });
    await expect(resolveVehicleScope(fastify, request)).resolves.toEqual({ kind: 'all' });
    vi.unstubAllEnvs();
    // A typo, or a leftover `true`, must not silently reopen the organisation.
    for (const value of ['true', 'all', 'ORGANIZATION', '1', '']) {
      vi.stubEnv('RBAC_UNGRANTED_USER_ACCESS', value);
      const ctx = makeCtx({ role: 'USER' });
      await expect(resolveVehicleScope(ctx.fastify, ctx.request), value).resolves.toEqual({
        kind: 'none',
      });
      vi.unstubAllEnvs();
    }
  });

  it('sees directly granted vehicles', async () => {
    const { fastify, request } = makeCtx({ vehicleGrants: ['v1', 'v2'] });
    expect(sorted(await resolveVehicleScope(fastify, request))).toEqual({
      kind: 'ids',
      ids: ['v1', 'v2'],
    });
  });

  it('sees a granted group and everything under it', async () => {
    const { fastify, request } = makeCtx({ groupGrants: ['g-east'] });
    expect(sorted(await resolveVehicleScope(fastify, request))).toEqual({
      kind: 'ids',
      ids: ['v1', 'v2'],
    });
  });

  it('adds a direct grant to a group grant', async () => {
    const { fastify, request } = makeCtx({ vehicleGrants: ['v3'], groupGrants: ['g-east'] });
    expect(sorted(await resolveVehicleScope(fastify, request))).toEqual({
      kind: 'ids',
      ids: ['v1', 'v2', 'v3'],
    });
  });

  it('holding a grant that resolves to no vehicle sees nothing', async () => {
    const { fastify, request } = makeCtx({ groupGrants: ['g-empty'] });
    await expect(resolveVehicleScope(fastify, request)).resolves.toEqual({ kind: 'none' });
  });

  it('is narrowed, never widened, by what it names', async () => {
    const { fastify, request } = makeCtx({ vehicleGrants: ['v1', 'v2'] });
    expect(await resolveVehicleScope(fastify, request, { vehicleIds: ['v2', 'v3'] })).toEqual({
      kind: 'ids',
      ids: ['v2'],
    });
  });

  it('gets none when the vehicles named are all outside the grant', async () => {
    const { fastify, request } = makeCtx({ vehicleGrants: ['v1'] });
    await expect(resolveVehicleScope(fastify, request, { vehicleIds: ['v3'] })).resolves.toEqual({
      kind: 'none',
    });
  });

  it("gets none for another organisation's vehicle even if it is granted", async () => {
    // A grant row can outlive a move between organisations; the vehicle lookup
    // is org-scoped, so a stale grant to a foreign vehicle confers nothing.
    const { fastify, request } = makeCtx({ vehicleGrants: ['v9'] });
    await expect(resolveVehicleScope(fastify, request)).resolves.toEqual({ kind: 'none' });
    await expect(resolveVehicleScope(fastify, request, { vehicleIds: ['v9'] })).resolves.toEqual({
      kind: 'none',
    });
  });

  it('intersects a named group with the grant: the part inside, nothing outside', async () => {
    const { fastify, request } = makeCtx({ vehicleGrants: ['v1', 'v3'] });
    expect(await resolveVehicleScope(fastify, request, { groupIds: ['g-root'] })).toEqual({
      kind: 'ids',
      ids: ['v1'],
    });
    await expect(resolveVehicleScope(fastify, request, { groupIds: ['g-west'] })).resolves.toEqual({
      kind: 'ids',
      ids: ['v3'],
    });
    await expect(
      resolveVehicleScope(fastify, request, { groupIds: ['g-foreign'] })
    ).resolves.toEqual({ kind: 'none' });
  });

  it('gets an empty intersection of group and vehicles as none', async () => {
    const { fastify, request } = makeCtx({ role: 'ADMIN' });
    await expect(
      resolveVehicleScope(fastify, request, { groupIds: ['g-west'], vehicleIds: ['v1'] })
    ).resolves.toEqual({ kind: 'none' });
  });
});
