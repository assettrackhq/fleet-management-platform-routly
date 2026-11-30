import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ssoPublicConfig } from '../../lib/auth.js';
import { responseSchemas } from '../../lib/openapi/response.js';

/**
 * What the sign-in page is allowed to know before anybody has signed in.
 *
 * Public by necessity: the button has to be drawn before there is a session,
 * and a page that renders "Sign in with single sign-on" against a deployment
 * that has no identity provider is worse than one that renders nothing.
 *
 * Nothing here is a secret. The provider id is what the browser will POST back
 * anyway, and the name is what the button says. The client id, the client
 * secret and the discovery URL stay on the server.
 *
 * The `sso` union mirrors `apps/frontend/src/lib/api/authProviders.ts`: disabled
 * carries nothing, enabled carries who to offer.
 */

const ssoConfigSchema = z.union([
  z.looseObject({ enabled: z.literal(false) }),
  z.looseObject({
    enabled: z.literal(true),
    providerId: z.string(),
    name: z.string(),
  }),
]);

const authProvidersResponses = responseSchemas({
  200: z.looseObject({
    password: z.boolean(),
    sso: ssoConfigSchema,
  }),
});

export default async function authProviderRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/auth/providers',
    {
      schema: {
        operationId: 'authProviders',
        summary: 'List sign-in methods',
        description:
          'Public, no authentication required. Returns whether password sign-in is available (always true) and the single sign-on configuration (disabled, or the identity provider id and display name) so a client can render the right login screen.',
        tags: ['auth'],
        response: authProvidersResponses.response,
      },
      config: { responseSchemas: authProvidersResponses.check },
    },
    async (_request: FastifyRequest, reply: FastifyReply) => {
      return reply.send({
        // Always on: this product has no build without it.
        password: true,
        sso: ssoPublicConfig,
      });
    }
  );
}
