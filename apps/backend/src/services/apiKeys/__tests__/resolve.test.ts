import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { resetApiKeyUsageThrottle, resolveApiKey } from '../ApiKeyService.js';
import { hashApiKey, mintApiKey } from '../token.js';

/**
 * Every reason a key that exists must still be refused.
 *
 * Each of these is a door that has to close behind a credential nobody
 * remembers issuing: the key was revoked, it aged out, the person left, or the
 * whole tenant was suspended. A row in the table is not authorisation.
 */

const { token, hash } = mintApiKey();

type Row = Record<string, unknown>;

function stub(row: Row | null) {
  const findUnique = vi.fn(async () => row);
  const update = vi.fn(async () => ({}));
  const fastify = {
    prisma: { apiKey: { findUnique, update } },
    log: { warn: vi.fn() },
  } as unknown as FastifyInstance;
  return { fastify, findUnique, update };
}

function live(over: Row = {}): Row {
  return {
    id: 'key_1',
    name: 'Nightly export',
    hash,
    organizationId: 'org_1',
    role: 'USER',
    createdById: 'usr_1',
    scopes: ['read'],
    expiresAt: null,
    revokedAt: null,
    Organization: { isActive: true },
    createdBy: { archivedAt: null, banned: false, role: 'ADMIN' },
    ...over,
  };
}

beforeEach(() => resetApiKeyUsageThrottle());

describe('resolving a key', () => {
  it('answers with the identity it stands for', async () => {
    const { fastify, findUnique } = stub(live());

    await expect(resolveApiKey(fastify, token)).resolves.toEqual({
      id: 'key_1',
      name: 'Nightly export',
      organizationId: 'org_1',
      role: 'USER',
      createdById: 'usr_1',
      scopes: ['read'],
    });
    // Looked up by digest, never by the token itself.
    expect(findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { hash } }));
  });

  it('acts at the role its creator holds today when they were demoted below it', async () => {
    const createdBy = { archivedAt: null, banned: false, role: 'USER' };
    const { fastify } = stub(live({ role: 'ADMIN', createdBy }));
    await expect(resolveApiKey(fastify, token)).resolves.toMatchObject({ role: 'USER' });
  });

  it('is never raised by a promotion of its creator', async () => {
    const createdBy = { archivedAt: null, banned: false, role: 'SUPER_ADMIN' };
    const { fastify } = stub(live({ role: 'MANAGER', createdBy }));
    await expect(resolveApiKey(fastify, token)).resolves.toMatchObject({ role: 'MANAGER' });
  });

  it('refuses a token that matches nothing', async () => {
    const { fastify } = stub(null);
    await expect(resolveApiKey(fastify, 'rk_nonsense')).resolves.toBeNull();
  });

  it.each([
    ['revoked', { revokedAt: new Date('2020-01-01') }],
    ['expired', { expiresAt: new Date('2020-01-01') }],
    ['issued by a deactivated person', { createdBy: { archivedAt: new Date(), banned: false } }],
    ['issued by a banned person', { createdBy: { archivedAt: null, banned: true } }],
    ['in a suspended organisation', { Organization: { isActive: false } }],
  ])('refuses a key that is %s', async (_label, over) => {
    const { fastify } = stub(live(over));
    await expect(resolveApiKey(fastify, token)).resolves.toBeNull();
  });

  it('accepts one whose expiry is still ahead', async () => {
    const { fastify } = stub(live({ expiresAt: new Date(Date.now() + 60_000) }));
    await expect(resolveApiKey(fastify, token)).resolves.not.toBeNull();
  });

  it('refuses a row whose digest is not the one asked for', async () => {
    // Belt and braces: the database found it, the comparison still checks.
    const { fastify } = stub(live({ hash: hashApiKey('rk_someone-elses') }));
    await expect(resolveApiKey(fastify, token)).resolves.toBeNull();
  });
});

describe('usage stamping', () => {
  it('writes once and then holds off', async () => {
    const { fastify, update } = stub(live());

    await resolveApiKey(fastify, token);
    await resolveApiKey(fastify, token);
    await resolveApiKey(fastify, token);

    // Three calls, one write: the stamp answers "was this used today", and a
    // write per request would put every read-only integration call through the
    // write path.
    expect(update).toHaveBeenCalledTimes(1);
  });
});
