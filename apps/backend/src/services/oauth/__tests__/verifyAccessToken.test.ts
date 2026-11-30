import type { FastifyInstance, FastifyRequest } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { hashOAuthToken } from '../../../lib/oauth/config.js';
import { grantedApiScopes } from '../scopes.js';
import { readOAuthBearer, verifyOAuthAccessToken } from '../verifyAccessToken.js';

/**
 * Every reason a token that exists must still be refused, and the one shape
 * of a token that is accepted. A row in the table is not authorisation.
 */

const RESOURCE = 'https://fms.example.com/api';
const SECRET = 'AbCdEfGhIjKlMnOpQrStUvWxYzAbCdEf';
const TOKEN = `routly_at_${SECRET}`;
const HOUR = 3_600_000;

type Row = Record<string, unknown>;

function stub(row: Row | null) {
  const findUnique = vi.fn(async () => row);
  const fastify = { prisma: { oauthAccessToken: { findUnique } } } as unknown as FastifyInstance;
  return { fastify, findUnique };
}

function user(over: Row = {}): Row {
  return {
    id: 'usr_1',
    email: 'ana@example.com',
    name: 'Ana',
    role: 'MANAGER',
    organizationId: 'org_1',
    archivedAt: null,
    banned: false,
    banExpires: null,
    Organization: { isActive: true },
    ...over,
  };
}

function live(over: Row = {}): Row {
  return {
    clientId: 'https://agent.example.com/client.json',
    scopes: ['read', 'write', 'offline_access'],
    resources: [RESOURCE],
    expiresAt: new Date(Date.now() + HOUR),
    revoked: null,
    client: { disabled: false },
    user: user(),
    ...over,
  };
}

const verify = (fastify: FastifyInstance) => verifyOAuthAccessToken(fastify, TOKEN, RESOURCE);

describe('an access token that is accepted', () => {
  it('answers with the person it acts for and the API scopes it carries', async () => {
    const { fastify, findUnique } = stub(live());

    await expect(verify(fastify)).resolves.toEqual({
      userId: 'usr_1',
      organizationId: 'org_1',
      role: 'MANAGER',
      scopes: ['read', 'write'],
      clientId: 'https://agent.example.com/client.json',
      email: 'ana@example.com',
      name: 'Ana',
    });
    // Looked up by the digest of what follows the prefix, never by the token.
    expect(findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { token: hashOAuthToken(SECRET) } })
    );
  });

  it('survives a ban that has run out', async () => {
    const banExpires = new Date(Date.now() - HOUR);
    const { fastify } = stub(live({ user: user({ banned: true, banExpires }) }));
    await expect(verify(fastify)).resolves.not.toBeNull();
  });

  it('acts as ADMIN, never SUPER_ADMIN, for a platform operator', async () => {
    const { fastify } = stub(live({ user: user({ role: 'SUPER_ADMIN' }) }));
    await expect(verify(fastify)).resolves.toMatchObject({ role: 'ADMIN' });
  });

  it('keeps every lower role as it is', async () => {
    for (const role of ['USER', 'MANAGER', 'ADMIN']) {
      const { fastify } = stub(live({ user: user({ role }) }));
      await expect(verify(fastify)).resolves.toMatchObject({ role });
    }
  });
});

describe('an access token that is refused', () => {
  const cases: Array<[string, Row | null]> = [
    ['unknown', null],
    ['expired', live({ expiresAt: new Date(Date.now() - 1) })],
    ['revoked', live({ revoked: new Date() })],
    ['minted for another resource', live({ resources: ['https://other.example.com/api'] })],
    ['minted with no audience at all', live({ resources: [] })],
    ['from a disabled client', live({ client: { disabled: true } })],
    ['for nobody (client credentials)', live({ user: null })],
    ['for a deactivated person', live({ user: user({ archivedAt: new Date() }) })],
    ['for a banned person', live({ user: user({ banned: true }) })],
    ['for a person with no organisation', live({ user: user({ organizationId: '' }) })],
    ['for a suspended organisation', live({ user: user({ Organization: { isActive: false } }) })],
  ];

  it.each(cases)('when %s', async (_label, row) => {
    const { fastify } = stub(row);
    await expect(verify(fastify)).resolves.toBeNull();
  });

  it('without touching the database when it is not one of ours', async () => {
    const { fastify, findUnique } = stub(live());
    await expect(verifyOAuthAccessToken(fastify, SECRET, RESOURCE)).resolves.toBeNull();
    await expect(verifyOAuthAccessToken(fastify, `rk_${SECRET}`, RESOURCE)).resolves.toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it('when OAuth is off and there is no resource to be the audience', async () => {
    const { fastify, findUnique } = stub(live());
    await expect(verifyOAuthAccessToken(fastify, TOKEN, undefined)).resolves.toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });
});

describe('scopes', () => {
  it('keeps only what an OAuth client may hold', () => {
    expect(grantedApiScopes(['read', 'commands:control', 'offline_access', 'openid'])).toEqual([
      'read',
    ]);
    expect(grantedApiScopes(['admin', 'commands', 'read', 'read'])).toEqual([
      'admin',
      'commands',
      'read',
    ]);
  });
});

describe('which bearer token is ours', () => {
  const request = (authorization?: string) =>
    ({ headers: authorization ? { authorization } : {} }) as FastifyRequest;

  it('is the one with the prefix', () => {
    expect(readOAuthBearer(request(`Bearer ${TOKEN}`))).toBe(TOKEN);
    expect(readOAuthBearer(request(`bearer  ${TOKEN} `))).toBe(TOKEN);
  });

  it('leaves session tokens and API keys to their own lookups', () => {
    expect(readOAuthBearer(request(`Bearer ${SECRET}`))).toBeNull();
    expect(readOAuthBearer(request(`Bearer ${SECRET}.c2lnbmF0dXJl`))).toBeNull();
    expect(readOAuthBearer(request('Bearer rk_abc'))).toBeNull();
    expect(readOAuthBearer(request(`Basic ${TOKEN}`))).toBeNull();
    expect(readOAuthBearer(request())).toBeNull();
  });
});
