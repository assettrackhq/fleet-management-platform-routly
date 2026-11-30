import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AuditAction } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { cursorResponse, isoDateTime, responseSchemas } from '../../lib/openapi/response.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { listAuditEntries } from '../../services/audit/entries.js';

/**
 * Reading the audit trail.
 *
 * Read-only by construction: there is no endpoint that edits or deletes a row,
 * because a record anyone can amend answers nothing. Retention is enforced by a
 * scheduled delete, not by the API.
 *
 * Scoped to the caller's organisation. A super-admin sees their own tenant's
 * history and no one else's, which is the same rule every other list obeys.
 */

const MAX_LIMIT = 200;

const querySchema = z.object({
  cursor: z
    .string()
    .optional()
    .describe('Opaque nextCursor from the preceding page. Omit for the first.'),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(MAX_LIMIT)
    .default(50)
    .describe('Rows per page, 1-200. Defaults to 50.'),
  action: z.string().optional().describe('Only entries of this action code, see listAuditActions.'),
  actorId: z.string().optional().describe('Only entries performed by this user id.'),
  /** Everything one API key did, e.g. while deciding whether to revoke it. */
  apiKeyId: z.string().optional().describe('Only entries performed through this API key id.'),
  result: z.enum(['success', 'failure']).optional().describe('Only successful or failed actions.'),
  /** ISO timestamps. Inclusive at both ends. */
  from: z.string().datetime().optional().describe('Earliest entry time, ISO 8601, inclusive.'),
  to: z.string().datetime().optional().describe('Latest entry time, ISO 8601, inclusive.'),
});

/** The `AuditLog` row, `changes` kept opaque: already redacted, any shape. */
const auditEntrySchema = z.looseObject({
  id: z.string(),
  organizationId: z.string().nullable().optional(),
  action: z.string(),
  actorId: z.string().nullable().optional(),
  actorType: z
    .enum(['USER', 'API_KEY', 'OAUTH_CLIENT'])
    .describe('Whether the person acted themselves or through a credential they issued'),
  apiKeyId: z.string().nullable().optional(),
  oauthClientId: z.string().nullable().optional(),
  /** The key behind an API_KEY row, so the trail can name it; null once deleted. */
  apiKey: z.looseObject({ id: z.string(), name: z.string(), prefix: z.string() }).nullable(),
  actorEmail: z.string().nullable().optional(),
  actorIp: z.string().nullable().optional(),
  targetType: z.string().nullable().optional(),
  targetId: z.string().nullable().optional(),
  targetName: z.string().nullable().optional(),
  changes: z.unknown().nullable().optional(),
  result: z.string(),
  reason: z.string().nullable().optional(),
  createdAt: isoDateTime(),
});

const auditListResponses = responseSchemas({ 200: cursorResponse(auditEntrySchema) });

const auditActionsResponses = responseSchemas({
  200: z.looseObject({ actions: z.array(z.string()) }),
});

export default async function adminAuditRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  fastify.get(
    '/v1/admin/audit',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ query: querySchema }),
        operationId: 'listAuditLogs',
        summary: 'List audit trail entries',
        description:
          'Returns audit entries for the organization, newest first, in keyset pages (default 50, max 200): pass the nextCursor of the response as cursor for the next page; nextCursor is null on the last page. Optionally filtered by action, actor, API key, result or time range. Read-only. Requires SUPER_ADMIN role.',
        tags: ['admin', 'audit'],
        response: auditListResponses.response,
      },
      config: { responseSchemas: auditListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const query = querySchema.parse(request.query);
      const organizationId = requireOrganizationId(request);

      const { entries, nextCursor, keyById } = await listAuditEntries(
        fastify,
        organizationId,
        query
      );

      return reply.send({
        data: entries.map((entry) => ({
          ...entry,
          apiKey: entry.apiKeyId ? (keyById.get(entry.apiKeyId) ?? null) : null,
        })),
        nextCursor,
      });
    }
  );

  /**
   * The actions this trail can contain, so the filter offers what exists rather
   * than a free-text box that silently matches nothing.
   */
  fastify.get(
    '/v1/admin/audit/actions',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        operationId: 'listAuditActions',
        summary: 'List known audit actions',
        description:
          'Returns every action code the audit trail can contain, sorted, for use as the action filter of listAuditLogs. Requires SUPER_ADMIN role.',
        tags: ['admin', 'audit'],
        response: auditActionsResponses.response,
      },
      config: { responseSchemas: auditActionsResponses.check },
    },
    async (_request: FastifyRequest, reply: FastifyReply) =>
      reply.send({ actions: Object.values(AuditAction).sort() })
  );
}
