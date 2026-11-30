import { SCOPE_MIN_ROLE, scopesAboveRole } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { mintApiKey } from '../../../services/apiKeys/index.js';
import {
  createApiKey,
  findApiKeyForRevoke,
  listApiKeys,
  stampApiKeyRevoked,
} from '../../../services/apiKeys/store.js';
import { badRequest, forbidden, notFound } from '../../../utils/httpErrors.js';
import {
  apiKeyCreateResponses,
  apiKeyListResponses,
  apiKeyParams,
  createBody,
  presentApiKey,
  RANK,
} from './schemas.js';

/**
 * Credentials for the things that are not people.
 *
 * WHY A KEY MAY NOT ADMINISTER KEYS
 *
 * Every handler here refuses a caller who authenticated with an API key, even
 * an ADMIN one. Without that rule a leaked key is not an incident that can be
 * closed: whoever holds it mints a second key, and revoking the first changes
 * nothing. Requiring a human session to manage credentials keeps revocation
 * final. It also means the answer to "who issued this" is always a person.
 *
 * WHY THE SECRET IS SHOWN ONCE
 *
 * The row holds a SHA-256 digest and the first eleven characters. Nothing can
 * recover the token, including this service — so the creation response is the
 * only time it exists outside the caller's hands, and losing it means issuing
 * another. That is the bargain every credible key store makes, and the
 * alternative is a database whose theft is a fleet-wide compromise.
 *
 * WHY A KEY HAS SCOPES AS WELL AS A ROLE
 *
 * The role caps what the key could ever do; the scopes say what this one
 * integration is trusted with (see `@routly/shared` scopes.ts). A reporting
 * script gets `read` and nothing else even when an admin issues it. A scope the
 * role cannot use is refused at creation rather than stored as a promise the
 * API will not keep.
 */

const ADMIN_ONLY_NOTE =
  'ADMIN role and a signed-in person: an API key or OAuth token is refused, so a ' +
  'leaked credential cannot mint another one.';

export default async function adminApiKeyRoutes(fastify: FastifyInstance) {
  const { requireAdmin } = fastify;

  /** The guard that makes revocation final. */
  const requireHuman = async (request: FastifyRequest, _reply: FastifyReply) => {
    // Any machine credential, OAuth included — not only the ones we can name.
    if (request.apiKeyId || (request.actorType && request.actorType !== 'USER')) {
      forbidden('API keys cannot manage API keys — sign in to administer credentials');
    }
  };

  fastify.get(
    '/v1/admin/api-keys',
    {
      preHandler: [requireHuman, requireAdmin],
      schema: {
        operationId: 'listApiKeys',
        summary: 'List the organisation API keys',
        description: `Every key in the organisation, revoked ones last, with its role, scopes and when it was last used. Never the secret. ${ADMIN_ONLY_NOTE}`,
        tags: ['admin', 'api-keys'],
        response: apiKeyListResponses.response,
      },
      config: { responseSchemas: apiKeyListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const rows = await listApiKeys(fastify, organizationId);
      return reply.send({ data: rows.map(presentApiKey) });
    }
  );

  fastify.post(
    '/v1/admin/api-keys',
    {
      preHandler: [requireHuman, requireAdmin],
      schema: {
        ...requestSchemas({ body: createBody }),
        operationId: 'createApiKey',
        summary: 'Issue an API key',
        description: `Issues a key and returns its secret in \`token\` — once, never again. The role is at most the issuer's own. Scopes default to \`read\`; \`commands\` needs a MANAGER key, \`commands:control\` and \`admin\` an ADMIN key. ${ADMIN_ONLY_NOTE}`,
        tags: ['admin', 'api-keys'],
        response: apiKeyCreateResponses.response,
      },
      config: { responseSchemas: apiKeyCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const body = createBody.parse(request.body);
      const actorRole = request.role ?? 'USER';

      // A key cannot be more powerful than the person issuing it, or an ADMIN
      // could manufacture a SUPER_ADMIN and hand it to a script.
      if ((RANK[body.role] ?? 0) > (RANK[actorRole] ?? 0)) {
        forbidden('An API key cannot be given a role above your own');
      }

      const scopes = [...new Set(body.scopes)];
      const beyondRole = scopesAboveRole(scopes, body.role);
      if (beyondRole.length > 0) {
        const detail = beyondRole
          .map((scope) => `'${scope}' needs a ${SCOPE_MIN_ROLE[scope]} key`)
          .join('; ');
        badRequest(`A ${body.role} key cannot hold these scopes: ${detail}`);
      }

      const expiresAt = body.expiresAt ? new Date(body.expiresAt) : null;
      if (expiresAt && expiresAt.getTime() <= Date.now()) {
        badRequest('expiresAt must be in the future');
      }

      const minted = mintApiKey();
      const created = await createApiKey(fastify, {
        organizationId,
        name: body.name,
        hash: minted.hash,
        prefix: minted.prefix,
        role: body.role,
        scopes,
        createdById: request.userId ?? '',
        expiresAt,
      });

      auditLog(fastify, {
        action: AuditAction.API_KEY_CREATED,
        actor: buildAuditActor(request),
        target: { type: 'apiKey', id: created.id, name: created.name },
        // The role and scopes are the part worth being able to look up later;
        // the secret is never written anywhere, here least of all.
        changes: {
          after: { role: created.role, scopes: created.scopes, expiresAt: created.expiresAt },
        },
        result: 'success',
      });

      return reply.status(201).send({ ...presentApiKey(created), token: minted.token });
    }
  );

  fastify.delete(
    '/v1/admin/api-keys/:id',
    {
      preHandler: [requireHuman, requireAdmin],
      schema: {
        ...requestSchemas({ params: apiKeyParams }),
        operationId: 'revokeApiKey',
        summary: 'Revoke an API key',
        description: `Stamps the key revoked; its next request answers 401. Revoking twice is not an error. ${ADMIN_ONLY_NOTE}`,
        tags: ['admin', 'api-keys'],
        response: { 204: { description: 'API key revoked' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = apiKeyParams.parse(request.params);

      const existing = await findApiKeyForRevoke(fastify, id, organizationId);
      if (!existing) notFound('API key not found');

      // Stamped rather than deleted: the audit trail has to keep something to
      // name, and a second revoke of the same key is not an error.
      const revoked = existing.revokedAt ? existing : await stampApiKeyRevoked(fastify, id);

      auditLog(fastify, {
        action: AuditAction.API_KEY_REVOKED,
        actor: buildAuditActor(request),
        target: { type: 'apiKey', id: revoked.id, name: revoked.name },
        result: 'success',
      });

      return reply.status(204).send();
    }
  );
}
