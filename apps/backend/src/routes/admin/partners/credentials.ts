import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import {
  isSecretStorageConfigured,
  partnerScope,
  sealSecret,
  secretHint,
} from '../../../lib/crypto/secretBox.js';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import {
  deleteCredential,
  findCredential,
  recordCredentialCheck,
  saveCredential,
} from '../../../services/partners/credential.js';
import { loadPartner, resolveToken } from '../../../services/partners/tree.js';
import { checkToken } from '../../../services/telemetry-providers/flespi/registry.js';
import { notFound, serviceUnavailable } from '../../../utils/httpErrors.js';
import { setCredentialResponses, testCredentialResponses } from './responses.js';
import { partnerIdParam, setCredentialSchema } from './schemas.js';

/**
 * A partner's Flespi token: stored, replaced, removed, tested.
 *
 * There is no endpoint that returns one. The console shows the hint and the
 * result of the last test, which is everything an operator needs to know about a
 * token they are not allowed to read.
 */
export function registerPartnerCredentialRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  fastify.put(
    '/v1/admin/partners/:id/credential',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerIdParam, body: setCredentialSchema }),
        operationId: 'setPartnerCredential',
        summary: 'Set a partner provider token',
        description:
          'Tests a Flespi token, then stores it encrypted for the partner, replacing any earlier one; the token is never returned, only a hint and the test result. Fails with 503 if secret storage is not configured. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: setCredentialResponses.response,
      },
      config: { responseSchemas: setCredentialResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = partnerIdParam.parse(request.params);
      const { token } = setCredentialSchema.parse(request.body);
      const partner = await loadPartner(fastify, id);

      if (!isSecretStorageConfigured()) {
        serviceUnavailable('SECRETS_MASTER_KEY is not configured, so tokens cannot be stored');
      }

      // Tested before it is stored. A token that does not work is not worth
      // keeping, and finding out at allocation time is finding out too late.
      const check = await checkToken(token.trim());

      const ciphertext = sealSecret(token.trim(), partnerScope(id));
      const hint = secretHint(token.trim());

      const credential = await saveCredential(
        fastify,
        id,
        { ciphertext, hint },
        { ok: check.ok, error: check.ok ? null : check.error }
      );

      auditLog(fastify, {
        action: AuditAction.PARTNER_CREDENTIAL_SET,
        actor: buildAuditActor(request),
        target: { type: 'partner', id, name: partner.name },
        // The hint only. The token itself never reaches a log line.
        changes: { after: { hint, provider: 'flespi', works: check.ok } },
        result: 'success',
      });

      return reply.send(credential);
    }
  );

  fastify.delete(
    '/v1/admin/partners/:id/credential',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerIdParam }),
        operationId: 'deletePartnerCredential',
        summary: 'Remove a partner provider token',
        description:
          'Deletes the stored provider token of a partner. Fails with 404 if none is stored. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: { 204: { description: 'Stored token removed' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = partnerIdParam.parse(request.params);
      const partner = await loadPartner(fastify, id);

      const existing = await findCredential(fastify, id);
      if (!existing) notFound('This partner has no stored token');

      await deleteCredential(fastify, id);

      auditLog(fastify, {
        action: AuditAction.PARTNER_CREDENTIAL_REMOVED,
        actor: buildAuditActor(request),
        target: { type: 'partner', id, name: partner.name },
        changes: { before: { hint: existing.hint } },
        result: 'success',
      });

      return reply.code(204).send();
    }
  );

  fastify.post(
    '/v1/admin/partners/:id/credential/test',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerIdParam }),
        operationId: 'testPartnerCredential',
        summary: 'Test a partner provider token',
        description:
          'Checks the token the partner actually operates with, which may be inherited from its integrator, and records the result. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: testCredentialResponses.response,
      },
      config: { responseSchemas: testCredentialResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = partnerIdParam.parse(request.params);
      await loadPartner(fastify, id);

      // Resolved rather than read: testing a sub-dealer has to test the token it
      // would actually operate with, which is usually its integrator's.
      const { token, ownerId, isInherited } = await resolveToken(fastify, id);
      const check = await checkToken(token);

      await recordCredentialCheck(fastify, ownerId, {
        ok: check.ok,
        error: check.ok ? null : check.error,
      });

      return reply.send({
        ok: check.ok,
        error: check.ok ? null : check.error,
        tokenOwnerId: ownerId,
        isInherited,
      });
    }
  );
}
