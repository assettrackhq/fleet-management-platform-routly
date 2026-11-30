import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { isoDateTime, paginatedResponse, responseSchemas } from '../../../lib/openapi/response.js';
import { createUser, deactivateUser, revokeSessions, updateUser } from './handlers.js';
import { getUser, listUsers } from './reads.js';
import type { ListQuerystring, UserParams } from './schemas.js';
import { createUserSchema, listUsersQuery, updateUserSchema, userParams } from './schemas.js';

/**
 * Admin user API. Everything here is super-admin only, and everything that
 * writes is audited.
 */

// `serializeUser` as the console reads it. `organization` is absent rather
// than null when the include misses, and the session counters default when the
// lookup is skipped — so both stay optional.
const adminUserSchema = z.looseObject({
  id: z.string(),
  email: z.string(),
  name: z.string().nullable(),
  role: z.string(),
  isActive: z.boolean(),
  createdAt: isoDateTime(),
  updatedAt: isoDateTime(),
  organization: z.looseObject({ id: z.string(), name: z.string(), slug: z.string() }).optional(),
  lastSignInAt: isoDateTime().nullable().optional(),
  activeSessions: z.number().optional(),
});

const userListResponses = responseSchemas({ 200: paginatedResponse(adminUserSchema) });

// Create answers with the identity only; the invite itself goes by email.
const userCreateResponses = responseSchemas({
  201: z.looseObject({ id: z.string(), email: z.string() }),
});

// Detail adds the preferences row, which is null until the user first signs in.
const userDetailResponses = responseSchemas({
  200: adminUserSchema.extend({
    preferences: z.looseObject({ id: z.string(), userId: z.string() }).nullable().optional(),
  }),
});

const userUpdateResponses = responseSchemas({ 200: adminUserSchema });

const revokeSessionsResponses = responseSchemas({
  200: z.looseObject({ revoked: z.number() }),
});
export default async function adminUsersRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  fastify.get<{ Querystring: ListQuerystring }>(
    '/v1/admin/users',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ query: listUsersQuery }),
        operationId: 'listAdminUsers',
        summary: 'List users across organizations',
        description:
          'Returns a page of users from every organization with session counters, filtered by search text, organization, role or active flag. Requires SUPER_ADMIN role.',
        tags: ['admin', 'users'],
        response: userListResponses.response,
      },
      config: { responseSchemas: userListResponses.check },
    },
    (request: FastifyRequest<{ Querystring: ListQuerystring }>, reply: FastifyReply) =>
      listUsers(fastify, request, reply)
  );

  fastify.post(
    '/v1/admin/users',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ body: createUserSchema }),
        operationId: 'createAdminUser',
        summary: 'Create a user',
        description:
          'Creates a user with a password in the given organization and sends the invite by email. Audited. Requires SUPER_ADMIN role.',
        tags: ['admin', 'users'],
        response: userCreateResponses.response,
      },
      config: { responseSchemas: userCreateResponses.check },
    },
    (request: FastifyRequest, reply: FastifyReply) => createUser(fastify, request, reply)
  );

  fastify.get<{ Params: UserParams }>(
    '/v1/admin/users/:id',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: userParams }),
        operationId: 'getAdminUser',
        summary: 'Get a user',
        description:
          'Returns one user with organization, preferences and session counters. Requires SUPER_ADMIN role.',
        tags: ['admin', 'users'],
        response: userDetailResponses.response,
      },
      config: { responseSchemas: userDetailResponses.check },
    },
    (request: FastifyRequest<{ Params: UserParams }>, reply: FastifyReply) =>
      getUser(fastify, request, reply)
  );

  fastify.patch<{ Params: UserParams }>(
    '/v1/admin/users/:id',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: userParams, body: updateUserSchema }),
        operationId: 'updateAdminUser',
        summary: 'Update a user',
        description:
          'Changes name, email, role, organization or active flag of a user. Audited. Requires SUPER_ADMIN role.',
        tags: ['admin', 'users'],
        response: userUpdateResponses.response,
      },
      config: { responseSchemas: userUpdateResponses.check },
    },
    (request: FastifyRequest<{ Params: UserParams }>, reply: FastifyReply) =>
      updateUser(fastify, request, reply)
  );

  fastify.delete<{ Params: UserParams }>(
    '/v1/admin/users/:id',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: userParams }),
        operationId: 'deactivateAdminUser',
        summary: 'Deactivate a user',
        description:
          'Marks the user inactive and closes all their sessions, and revokes the OAuth tokens of every agent they connected; the account is kept. Audited. Requires SUPER_ADMIN role.',
        tags: ['admin', 'users'],
        response: { 204: { description: 'User deactivated and sessions closed' } },
      },
    },
    (request: FastifyRequest<{ Params: UserParams }>, reply: FastifyReply) =>
      deactivateUser(fastify, request, reply)
  );

  /**
   * Sign a user out everywhere without touching their account — the action for
   * a lost laptop, where deactivating would be too much.
   */
  fastify.post<{ Params: UserParams }>(
    '/v1/admin/users/:id/revoke-sessions',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: userParams }),
        operationId: 'revokeAdminUserSessions',
        summary: 'Revoke all sessions of a user',
        description:
          'Signs the user out everywhere without changing the account — browser sessions and the OAuth tokens of every agent they connected — and returns the number of sessions closed. The agents can be authorised again by signing in. Audited. Requires SUPER_ADMIN role.',
        tags: ['admin', 'users'],
        response: revokeSessionsResponses.response,
      },
      config: { responseSchemas: revokeSessionsResponses.check },
    },
    (request: FastifyRequest<{ Params: UserParams }>, reply: FastifyReply) =>
      revokeSessions(fastify, request, reply)
  );
}
