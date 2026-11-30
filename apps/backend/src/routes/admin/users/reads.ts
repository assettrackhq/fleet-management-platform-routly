import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  findUserDetail,
  listUsersPage,
  sessionActivityFor,
} from '../../../services/users/admin.js';
import { notFound } from '../../../utils/httpErrors.js';
import { type ListQuerystring, type Role, serializeUser, type UserParams } from './schemas.js';

export async function listUsers(
  fastify: FastifyInstance,
  request: FastifyRequest<{ Querystring: ListQuerystring }>,
  reply: FastifyReply
) {
  const page = Math.max(1, parseInt(request.query.page || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(request.query.limit || '20', 10)));
  const { search, organizationId, role, isActive } = request.query;
  const isActiveFilter = isActive !== undefined ? isActive === 'true' : undefined;

  const { users, total } = await listUsersPage(fastify, {
    search,
    organizationId,
    // The cast includes MANAGER: leaving it out would type filtering by it as
    // impossible while the backend treats managers as a first-class role.
    role: role as Role | undefined,
    isActive: isActiveFilter,
    page,
    limit,
  });

  const sessions = await sessionActivityFor(
    fastify,
    users.map((user) => user.id)
  );

  return reply.send({
    data: users.map((user) => serializeUser(user, sessions.get(user.id))),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
}

export async function getUser(
  fastify: FastifyInstance,
  request: FastifyRequest<{ Params: UserParams }>,
  reply: FastifyReply
) {
  const user = await findUserDetail(fastify, request.params.id);
  if (!user) {
    notFound('User not found');
  }

  const sessions = await sessionActivityFor(fastify, [user.id]);
  return reply.send({
    ...serializeUser(user, sessions.get(user.id)),
    preferences: user.UserPreferences,
  });
}
