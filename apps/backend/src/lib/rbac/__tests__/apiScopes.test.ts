import { scopesAboveRole } from '@routly/shared';
import type { FastifyRequest } from 'fastify';
import { describe, expect, it } from 'vitest';
import { AppError } from '../../appError.js';
import { assertCommandScopes, assertRequestScope, requiredScope } from '../apiScopes.js';

/**
 * Which scope a machine credential needs, decided from the method and path.
 *
 * The cases that matter are the ones a key must not slip through: a write
 * dressed as a read, the admin area reached by a read, and the immobiliser
 * reached with `commands` alone or without a name for the retry.
 */

function request(over: {
  method?: string;
  url?: string;
  route?: string;
  scopes?: readonly string[];
  headers?: Record<string, string>;
}): FastifyRequest {
  return {
    method: over.method ?? 'GET',
    url: over.url ?? '/v1/vehicles',
    routeOptions: { url: over.route },
    scopes: over.scopes,
    headers: over.headers ?? {},
  } as unknown as FastifyRequest;
}

function statusOf(run: () => void): number | null {
  try {
    run();
    return null;
  } catch (error) {
    if (error instanceof AppError) return error.statusCode;
    throw error;
  }
}

describe('requiredScope', () => {
  it.each([
    ['GET', '/v1/vehicles', 'read'],
    ['HEAD', '/v1/vehicles', 'read'],
    ['OPTIONS', '/v1/trips', 'read'],
    ['get', '/v1/trips?from=2026-01-01', 'read'],
    ['POST', '/v1/geofences', 'write'],
    ['PUT', '/v1/vehicles/abc', 'write'],
    ['PATCH', '/v1/trips/abc', 'write'],
    ['DELETE', '/v1/geofences/abc', 'write'],
    ['GET', '/v1/admin/users', 'admin'],
    ['GET', '/v1/admin', 'admin'],
    ['POST', '/v1/admin/api-keys', 'admin'],
    ['GET', '/v1/admin?page=2', 'admin'],
    ['GET', '/v1/analysis-profiles', 'read'],
    ['PUT', '/v1/analysis-profiles', 'admin'],
    ['DELETE', '/v1/analysis-profiles/abc', 'admin'],
    ['GET', '/v1/device-types', 'read'],
    ['POST', '/v1/device-types', 'admin'],
    ['PATCH', '/v1/device-types/abc', 'admin'],
    ['GET', '/v1/devices', 'read'],
    ['GET', '/v1/devices?vehicleId=abc', 'read'],
    ['POST', '/v1/devices', 'admin'],
    ['PATCH', '/v1/devices/:id', 'admin'],
    ['DELETE', '/v1/devices/abc', 'admin'],
    ['GET', '/v1/trips/recalculations/current', 'read'],
    ['POST', '/v1/trips/recalculations', 'admin'],
    ['PATCH', '/v1/trips/abc', 'write'],
    ['GET', '/v1/fuel/recalculations/current', 'read'],
    ['POST', '/v1/fuel/recalculations', 'admin'],
    ['POST', '/v1/reports/generate', 'read'],
    ['POST', '/v1/reports/export', 'read'],
    ['POST', '/v1/jobs', 'read'],
    ['POST', '/v1/reports/templates', 'write'],
    ['DELETE', '/v1/jobs', 'write'],
  ])('%s %s needs %s', (method, path, scope) => {
    expect(requiredScope(method, path)).toBe(scope);
  });

  it('does not treat a lookalike prefix as the admin area', () => {
    expect(requiredScope('GET', '/v1/administrators')).toBe('read');
  });

  it.each([
    '/v1/devices-archive',
    '/v1/devicesx/abc',
    '/v1/users/me/device-tokens',
    '/v1/trips/recalculations-log',
  ])('does not treat lookalike %s as an admin write', (path) => {
    expect(requiredScope('POST', path)).toBe('write');
  });
});

describe('assertRequestScope', () => {
  it('leaves a browser session alone', () => {
    expect(statusOf(() => assertRequestScope(request({ method: 'DELETE' })))).toBeNull();
  });

  it('refuses a read-only key a write', () => {
    const req = request({ method: 'POST', url: '/v1/geofences', scopes: ['read'] });
    expect(statusOf(() => assertRequestScope(req))).toBe(403);
  });

  it('names the missing scope', () => {
    const req = request({ method: 'POST', url: '/v1/geofences', scopes: ['read'] });
    expect(() => assertRequestScope(req)).toThrow(/'write'/);
  });

  it('lets a write key write without granting it reads', () => {
    const post = request({ method: 'POST', url: '/v1/geofences', scopes: ['write'] });
    const get = request({ method: 'GET', url: '/v1/geofences', scopes: ['write'] });
    expect(statusOf(() => assertRequestScope(post))).toBeNull();
    expect(statusOf(() => assertRequestScope(get))).toBe(403);
  });

  it('decides on the matched route, not on an encoded raw URL', () => {
    // The router decodes `%61` to `a`, so this reaches the admin routes.
    const req = request({
      url: '/v1/%61dmin/users',
      route: '/v1/admin/users',
      scopes: ['read', 'write'],
    });
    expect(statusOf(() => assertRequestScope(req))).toBe(403);
  });

  it('refuses a write key a device change, on the matched route', () => {
    const req = request({
      method: 'PATCH',
      url: '/v1/devices/abc',
      route: '/v1/devices/:id',
      scopes: ['read', 'write'],
    });
    expect(() => assertRequestScope(req)).toThrow(/'admin'/);
  });

  it('admits an admin key to the admin area', () => {
    const req = request({ url: '/v1/admin/users', route: '/v1/admin/users', scopes: ['admin'] });
    expect(statusOf(() => assertRequestScope(req))).toBeNull();
  });
});

describe('assertCommandScopes', () => {
  const key = { 'idempotency-key': 'retry-1' };

  it('leaves a browser session alone, even for the immobiliser', () => {
    expect(statusOf(() => assertCommandScopes(request({}), 'ENGINE_STOP'))).toBeNull();
  });

  it('needs commands for a position request', () => {
    expect(
      statusOf(() => assertCommandScopes(request({ scopes: ['write'] }), 'REQUEST_POSITION'))
    ).toBe(403);
    expect(
      statusOf(() =>
        assertCommandScopes(request({ scopes: ['write', 'commands'] }), 'REQUEST_POSITION')
      )
    ).toBeNull();
  });

  it.each(['ENGINE_STOP', 'ENGINE_RESUME', 'OUTPUT_ON', 'OUTPUT_OFF', 'REBOOT', 'CUSTOM'])(
    'refuses %s with commands alone',
    (type) => {
      const req = request({ scopes: ['write', 'commands'], headers: key });
      expect(statusOf(() => assertCommandScopes(req, type))).toBe(403);
    }
  );

  it('demands an Idempotency-Key for a control command', () => {
    const bare = request({ scopes: ['write', 'commands:control'] });
    const blank = request({
      scopes: ['write', 'commands:control'],
      headers: { 'idempotency-key': '  ' },
    });
    expect(statusOf(() => assertCommandScopes(bare, 'ENGINE_STOP'))).toBe(400);
    expect(statusOf(() => assertCommandScopes(blank, 'ENGINE_STOP'))).toBe(400);
  });

  it('sends a control command with the scope and a key', () => {
    const req = request({ scopes: ['write', 'commands:control'], headers: key });
    expect(statusOf(() => assertCommandScopes(req, 'ENGINE_STOP'))).toBeNull();
  });

  it('lets commands:control stand in for commands', () => {
    const req = request({ scopes: ['write', 'commands:control'] });
    expect(statusOf(() => assertCommandScopes(req, 'REQUEST_POSITION'))).toBeNull();
  });
});

describe('scopesAboveRole', () => {
  it.each([
    ['USER', ['read', 'write'], []],
    ['USER', ['commands'], ['commands']],
    ['MANAGER', ['commands'], []],
    ['MANAGER', ['commands:control', 'admin'], ['commands:control', 'admin']],
    ['ADMIN', ['read', 'write', 'commands', 'commands:control', 'admin'], []],
  ] as const)('a %s key with %j is refused %j', (role, scopes, refused) => {
    expect(scopesAboveRole(scopes, role)).toEqual(refused);
  });
});
