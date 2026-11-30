import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  intersectScopes,
  resolveVehicleScope,
  scopeMatcher,
  toPrismaWhere,
  toVehicleIdFilter,
} from '../vehicleScope.js';
import { makeCtx } from './vehicleScope.fixtures.js';

afterEach(() => vi.unstubAllEnvs());

describe('resolveVehicleScope: a named driver', () => {
  it('narrows to the vehicles that driver is driving', async () => {
    const { fastify, request } = makeCtx({ role: 'ADMIN' });
    // d1 drives v4 and d2 drives v5, each by an open assignment.
    expect(await resolveVehicleScope(fastify, request, { driverId: 'd1' })).toEqual({
      kind: 'ids',
      ids: ['v4'],
    });
    expect(await resolveVehicleScope(fastify, request, { driverId: 'd2' })).toEqual({
      kind: 'ids',
      ids: ['v5'],
    });
    await expect(resolveVehicleScope(fastify, request, { driverId: 'nobody' })).resolves.toEqual({
      kind: 'none',
    });
  });

  it('is intersected with the grant', async () => {
    const { fastify, request } = makeCtx({ vehicleGrants: ['v1'] });
    await expect(resolveVehicleScope(fastify, request, { driverId: 'd1' })).resolves.toEqual({
      kind: 'none',
    });
  });
});

describe('intersectScopes', () => {
  it('is `all` when nothing narrows', () => {
    expect(intersectScopes([])).toEqual({ kind: 'all' });
    expect(intersectScopes([null, null])).toEqual({ kind: 'all' });
  });

  it('returns the one set that narrows, deduplicated', () => {
    expect(intersectScopes([null, ['a', 'b', 'a']])).toEqual({ kind: 'ids', ids: ['a', 'b'] });
  });

  it('keeps only what every set holds, and none when that is empty', () => {
    expect(intersectScopes([['a', 'b', 'c'], null, ['b', 'c', 'd'], ['c']])).toEqual({
      kind: 'ids',
      ids: ['c'],
    });
    expect(intersectScopes([['a'], ['b']])).toEqual({ kind: 'none' });
    expect(intersectScopes([[], null])).toEqual({ kind: 'none' });
  });
});

describe('what a scope turns into', () => {
  it('filters Prisma on the column asked for, and `none` still filters', () => {
    expect(toPrismaWhere({ kind: 'all' })).toEqual({});
    expect(toPrismaWhere({ kind: 'ids', ids: ['a'] })).toEqual({ id: { in: ['a'] } });
    expect(toPrismaWhere({ kind: 'ids', ids: ['a'] }, 'vehicleId')).toEqual({
      vehicleId: { in: ['a'] },
    });
    expect(toPrismaWhere({ kind: 'none' }, 'vehicleId')).toEqual({ vehicleId: { in: [] } });
  });

  it('filters telemetry on null, the ids, or an empty set', () => {
    expect(toVehicleIdFilter({ kind: 'all' })).toBeNull();
    expect(toVehicleIdFilter({ kind: 'ids', ids: ['a'] })).toEqual(['a']);
    expect(toVehicleIdFilter({ kind: 'none' })).toEqual([]);
  });

  it('matches membership', () => {
    expect(scopeMatcher({ kind: 'all' })('x')).toBe(true);
    expect(scopeMatcher({ kind: 'none' })('x')).toBe(false);
    const matcher = scopeMatcher({ kind: 'ids', ids: ['a'] });
    expect([matcher('a'), matcher('b')]).toEqual([true, false]);
  });
});
