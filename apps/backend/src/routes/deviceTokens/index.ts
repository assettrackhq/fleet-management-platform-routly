import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { requestSchemas } from '../../lib/openapi/request.js';
import { registerDeviceToken, unregisterDeviceToken } from '../../services/push/deviceTokens.js';
import { getUserId } from '../users/helpers.js';

export const registerBody = z.object({
  token: z
    .string()
    .min(8)
    .max(512)
    .describe('Push token issued by APNs, FCM or the browser, 8-512 characters.'),
  platform: z.enum(['IOS', 'ANDROID', 'WEB']).describe('Platform the token belongs to.'),
});

/**
 * Where a phone says how to reach it.
 *
 * Registration works whether or not anything can send yet: the app should not
 * have to be changed on the day a transport is chosen, and a fleet with no
 * registered device is a different problem from a fleet with no transport —
 * `AlertDelivery` records which one happened.
 */
export default async function deviceTokenRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  fastify.put(
    '/v1/users/me/device-tokens',
    {
      schema: {
        ...requestSchemas({ body: registerBody }),
        operationId: 'registerDeviceToken',
        summary: 'Register a device for push',
        description:
          'Registers (or re-registers) a mobile or web push token for the authenticated user. Upserts on the token, so calling it again moves a token to the current user and refreshes lastSeenAt. Returns 204 with no body. Meant for the Routly apps, rarely useful to an agent. Any authenticated role.',
        tags: ['users'],
        response: { 204: { description: 'Device registered' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = getUserId(request);
      const { token, platform } = registerBody.parse(request.body);

      await registerDeviceToken(fastify, userId, token, platform);

      return reply.status(204).send();
    }
  );

  fastify.delete(
    '/v1/users/me/device-tokens/:token',
    {
      schema: {
        operationId: 'unregisterDeviceToken',
        summary: 'Unregister a device from push',
        description:
          'Removes a push token owned by the authenticated user so it stops receiving push notifications. Deleting a token that does not exist or belongs to someone else is a no-op. Returns 204 with no body. Any authenticated role.',
        tags: ['users'],
        params: {
          type: 'object',
          properties: {
            token: { type: 'string', description: 'The push token to unregister (URL-encoded).' },
          },
          required: ['token'],
        },
        response: { 204: { description: 'Device unregistered' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = getUserId(request);
      const { token } = z.object({ token: z.string() }).parse(request.params);

      await unregisterDeviceToken(fastify, userId, token);
      return reply.status(204).send();
    }
  );
}
