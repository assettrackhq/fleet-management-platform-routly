import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { isoDateTime, listResponse, responseSchemas } from '../../lib/openapi/response.js';
import { listConnectedApps, revokeConnectedApp } from '../../services/oauth/connectedApps.js';
import { forbidden, notFound, unauthorized } from '../../utils/httpErrors.js';

/**
 * The AI agents and other OAuth apps a person has let act for them.
 *
 * Their own grants only, so no tenant or role check beyond being signed in.
 * A person in a browser only: an agent must not be able to read the list of
 * its siblings, or disconnect one — and a key or token that could revoke
 * grants would make revocation something a leaked credential can undo.
 */

const connectedApp = z.looseObject({
  id: z.string().describe('Grant id; what DELETE takes.'),
  clientId: z
    .string()
    .describe('OAuth client id: for most agents, the URL of their metadata document.'),
  name: z.string().nullable().describe('Client name, from its metadata.'),
  uri: z.string().nullable().describe('Client home page, from its metadata.'),
  icon: z.string().nullable().describe('Client logo URL, from its metadata.'),
  scopes: z.array(z.string()).describe('API scopes granted: read, write, commands, admin.'),
  createdAt: isoDateTime().describe('When the grant was first approved.'),
  updatedAt: isoDateTime().describe('When it was last approved again.'),
});

const listResponses = responseSchemas({ 200: listResponse(connectedApp) });

const params = z.object({
  id: z.string().min(1).describe('Grant id from the list.'),
});

function requirePerson(request: FastifyRequest): string {
  if (!request.userId) unauthorized('User not authenticated');
  if (request.apiKeyId || (request.actorType && request.actorType !== 'USER')) {
    forbidden('Connected apps are managed by a signed-in person, not by an API key or an agent');
  }
  return request.userId;
}

export default async function connectedAppRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/users/me/connected-apps',
    {
      schema: {
        operationId: 'listConnectedApps',
        summary: 'List connected apps',
        description:
          'The OAuth apps (AI agents and other MCP clients) the signed-in person has authorized to act for them, with the scopes each holds. Browser session only; API keys and OAuth tokens get 403.',
        tags: ['auth', 'users'],
        response: listResponses.response,
      },
      config: { responseSchemas: listResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = requirePerson(request);
      return reply.send({ data: await listConnectedApps(fastify, userId) });
    }
  );

  fastify.delete(
    '/v1/users/me/connected-apps/:id',
    {
      schema: {
        ...requestSchemas({ params }),
        operationId: 'revokeConnectedApp',
        summary: 'Disconnect an app',
        description:
          'Revokes one grant: deletes the consent and every access and refresh token issued under it, so the app’s next request answers 401 and it must ask again. 404 for an id that is not one of the caller’s grants. Browser session only; API keys and OAuth tokens get 403.',
        tags: ['auth', 'users'],
        response: { 204: { description: 'Grant revoked' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const userId = requirePerson(request);
      const { id } = params.parse(request.params);
      if (!(await revokeConnectedApp(fastify, userId, id))) notFound('Connected app not found');
      auditLog(fastify, {
        action: AuditAction.OAUTH_APP_REVOKED,
        actor: buildAuditActor(request),
        target: { type: 'oauth_consent', id },
        result: 'success',
      });
      return reply.status(204).send();
    }
  );
}
