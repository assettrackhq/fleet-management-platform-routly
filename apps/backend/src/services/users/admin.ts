import type { Prisma, User } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { forgetConfig } from '../ingest/configCache.js';
import { deleteOAuthTokensOf } from '../oauth/index.js';

const orgSelect = { id: true, name: true, slug: true } as const;

export interface SessionActivity {
  lastSignInAt: Date | null;
  activeSessions: number;
}

/** Newest session start and live session count, for a page of users at once. */
export async function sessionActivityFor(fastify: FastifyInstance, userIds: string[]) {
  if (userIds.length === 0) return new Map<string, SessionActivity>();

  const now = new Date();
  const [newest, active] = await Promise.all([
    fastify.prisma.session.groupBy({
      by: ['userId'],
      where: { userId: { in: userIds } },
      _max: { createdAt: true },
    }),
    fastify.prisma.session.groupBy({
      by: ['userId'],
      where: { userId: { in: userIds }, expiresAt: { gt: now } },
      _count: { _all: true },
    }),
  ]);

  const activeByUser = new Map(active.map((row) => [row.userId, row._count._all]));
  const result = new Map<string, SessionActivity>();
  for (const id of userIds) {
    result.set(id, {
      lastSignInAt: newest.find((row) => row.userId === id)?._max.createdAt ?? null,
      activeSessions: activeByUser.get(id) ?? 0,
    });
  }
  return result;
}

export interface UserListFilter {
  search?: string;
  organizationId?: string;
  role?: User['role'];
  isActive?: boolean;
  page: number;
  limit: number;
}

export async function listUsersPage(fastify: FastifyInstance, filter: UserListFilter) {
  const { search, organizationId, role, isActive, page, limit } = filter;
  const where = {
    ...(search && {
      OR: [
        { name: { contains: search, mode: 'insensitive' as const } },
        { email: { contains: search, mode: 'insensitive' as const } },
      ],
    }),
    ...(organizationId && { organizationId }),
    ...(role && { role }),
    ...(isActive !== undefined && { archivedAt: isActive ? null : { not: null } }),
  };

  const [users, total] = await Promise.all([
    fastify.prisma.user.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      include: { Organization: { select: orgSelect } },
    }),
    fastify.prisma.user.count({ where }),
  ]);
  return { users, total };
}

export function findUserDetail(fastify: FastifyInstance, id: string) {
  return fastify.prisma.user.findUnique({
    where: { id },
    include: { Organization: { select: orgSelect }, UserPreferences: true },
  });
}

export function findUserById(fastify: FastifyInstance, id: string) {
  return fastify.prisma.user.findUnique({ where: { id } });
}

export async function updateUserAccount(
  fastify: FastifyInstance,
  id: string,
  data: Prisma.UserUncheckedUpdateInput & { isActive?: boolean }
) {
  const user = await fastify.prisma.user.update({
    where: { id },
    data: {
      ...(({ isActive, ...rest }) => rest)(data),
      ...(data.isActive !== undefined ? { archivedAt: data.isActive ? null : new Date() } : {}),
    },
    include: { Organization: { select: orgSelect } },
  });
  await forgetConfig(fastify.cache, user.organizationId, 'notify-users');
  return user;
}

/** Deactivates the account and deletes its sessions and OAuth tokens; returns the sessions removed. */
export async function deactivateUserAccount(fastify: FastifyInstance, id: string) {
  const [, revoked] = await fastify.prisma.$transaction([
    fastify.prisma.user.update({ where: { id }, data: { archivedAt: new Date() } }),
    fastify.prisma.session.deleteMany({ where: { userId: id } }),
    ...deleteOAuthTokensOf(fastify.prisma, id),
  ]);
  return revoked.count;
}

/** Deletes every session and OAuth token of a user; returns the sessions removed. */
export async function revokeUserSessions(fastify: FastifyInstance, id: string) {
  const [revoked] = await fastify.prisma.$transaction([
    fastify.prisma.session.deleteMany({ where: { userId: id } }),
    ...deleteOAuthTokensOf(fastify.prisma, id),
  ]);
  return revoked.count;
}
