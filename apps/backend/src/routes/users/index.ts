import { UpdateUserPreferencesSchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { loadChannels } from '../../services/notifications/preferences.js';
import {
  findUserWithOrganization,
  getOrCreatePreferences,
  savePreferences,
} from '../../services/users/profile.js';
import { notFound } from '../../utils/httpErrors.js';
import {
  buildChannelChanges,
  buildPreferencesUpdateInput,
  formatPreferencesResponse,
  getUserId,
} from './helpers.js';
import {
  documentedUpdatePreferences,
  userPreferencesResponses,
  userProfileResponses,
} from './schemas.js';

/**
 * Users API routes
 */
export default async function userRoutes(fastify: FastifyInstance) {
  // Everything here reads or writes the caller's own row.
  fastify.addHook('preHandler', fastify.requireTenant);

  /**
   * GET /v1/users/me
   * Get current user profile
   */
  fastify.get(
    '/v1/users/me',
    {
      schema: {
        operationId: 'getCurrentUser',
        summary: 'Get current user profile',
        description:
          'Returns the authenticated user (id, email, name, role) with their organization (id, name, slug). Use it to learn who you are acting as and your role. Any authenticated role.',
        tags: ['users'],
        response: userProfileResponses.response,
      },
      config: { responseSchemas: userProfileResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = getUserId(request);

      const user = await findUserWithOrganization(fastify, userId);

      if (!user) {
        notFound('User not found');
      }

      return reply.send({
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        organizationId: user.organizationId,
        organization: user.Organization,
        createdAt: user.createdAt.toISOString(),
        updatedAt: user.updatedAt.toISOString(),
      });
    }
  );

  /**
   * GET /v1/users/me/preferences
   * Get user preferences (auto-create if not exists)
   */
  fastify.get(
    '/v1/users/me/preferences',
    {
      schema: {
        operationId: 'getUserPreferences',
        summary: 'Get user preferences',
        description:
          "Returns the authenticated user's display, unit, map and notification preferences. A row with defaults is created on first read, so this always succeeds. Any authenticated role.",
        tags: ['users'],
        response: userPreferencesResponses.response,
      },
      config: { responseSchemas: userPreferencesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = getUserId(request);

      const preferences = await getOrCreatePreferences(fastify, userId);

      return reply.send(
        formatPreferencesResponse(preferences, await loadChannels(fastify.prisma, userId))
      );
    }
  );

  /**
   * PATCH /v1/users/me/preferences
   * Update user preferences (partial update)
   */
  fastify.patch(
    '/v1/users/me/preferences',
    {
      schema: {
        ...requestSchemas({ body: documentedUpdatePreferences }),
        operationId: 'updateUserPreferences',
        summary: 'Update user preferences',
        description:
          "Partially updates the authenticated user's preferences: send only the fields to change, omitted fields keep their value. Returns the full updated preferences. Only affects the caller's own row. Any authenticated role.",
        tags: ['users'],
        response: userPreferencesResponses.response,
      },
      config: { responseSchemas: userPreferencesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = getUserId(request);
      const data = UpdateUserPreferencesSchema.parse(request.body);

      const updateData = buildPreferencesUpdateInput(data);

      const updated = await savePreferences(fastify, userId, updateData, buildChannelChanges(data));

      return reply.send(
        formatPreferencesResponse(updated, await loadChannels(fastify.prisma, userId))
      );
    }
  );
}
