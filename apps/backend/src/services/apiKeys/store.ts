import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';

const SELECT = {
  id: true,
  name: true,
  prefix: true,
  role: true,
  scopes: true,
  createdById: true,
  lastUsedAt: true,
  expiresAt: true,
  revokedAt: true,
  createdAt: true,
  createdBy: { select: { email: true, name: true } },
} as const;

const REVOKE_SELECT = { id: true, name: true, revokedAt: true } as const;

/** Every key of an organization, revoked ones last. */
export function listApiKeys(fastify: FastifyInstance, organizationId: string) {
  return fastify.prisma.apiKey.findMany({
    where: { organizationId },
    select: SELECT,
    orderBy: [{ revokedAt: 'asc' }, { createdAt: 'desc' }],
  });
}

export function createApiKey(fastify: FastifyInstance, data: Prisma.ApiKeyUncheckedCreateInput) {
  return fastify.prisma.apiKey.create({ data, select: SELECT });
}

export function findApiKeyForRevoke(fastify: FastifyInstance, id: string, organizationId: string) {
  return fastify.prisma.apiKey.findFirst({
    where: { id, organizationId },
    select: REVOKE_SELECT,
  });
}

export function stampApiKeyRevoked(fastify: FastifyInstance, id: string) {
  return fastify.prisma.apiKey.update({
    where: { id },
    data: { revokedAt: new Date() },
    select: REVOKE_SELECT,
  });
}

/** Id, name and prefix of the given keys that belong to the organization. */
export function namesOfApiKeys(fastify: FastifyInstance, ids: string[], organizationId: string) {
  return fastify.prisma.apiKey.findMany({
    where: { id: { in: ids }, organizationId },
    select: { id: true, name: true, prefix: true },
  });
}
