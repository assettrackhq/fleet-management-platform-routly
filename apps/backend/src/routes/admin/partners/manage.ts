import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import {
  createPartner,
  deletePartner,
  findPartnerBySlug,
  partnerDeleteBlockers,
  updatePartner,
} from '../../../services/partners/directory.js';
import { assertParentIsUsable, loadPartner } from '../../../services/partners/tree.js';
import { badRequest, conflict } from '../../../utils/httpErrors.js';
import { partnerCreateResponses, partnerUpdateResponses } from './responses.js';
import { createPartnerSchema, partnerIdParam, updatePartnerSchema } from './schemas.js';

/** Partner writes: create, update and delete, each audited. */
export function registerPartnerManageRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  fastify.post(
    '/v1/admin/partners',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ body: createPartnerSchema }),
        operationId: 'createPartner',
        summary: 'Create a partner',
        description:
          'Creates an integrator, or a sub-dealer when parentId is given, and writes an audit log entry. Fails with 409 if the slug is taken. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: partnerCreateResponses.response,
      },
      config: { responseSchemas: partnerCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const data = createPartnerSchema.parse(request.body);

      const existing = await findPartnerBySlug(fastify, data.slug);
      if (existing) conflict('A partner with this slug already exists');

      await assertParentIsUsable(fastify, null, data.parentId);

      const partner = await createPartner(fastify, data);

      auditLog(fastify, {
        action: AuditAction.PARTNER_CREATED,
        actor: buildAuditActor(request),
        target: { type: 'partner', id: partner.id, name: partner.name },
        changes: { after: { slug: partner.slug, parentId: partner.parentId } },
        result: 'success',
      });

      return reply.code(201).send(partner);
    }
  );

  fastify.patch(
    '/v1/admin/partners/:id',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerIdParam, body: updatePartnerSchema }),
        operationId: 'updatePartner',
        summary: 'Update a partner',
        description:
          'Changes the name, slug, parent, contact details, notes or active flag of a partner; omitted fields stay unchanged. Fails with 409 if the new slug is taken. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: partnerUpdateResponses.response,
      },
      config: { responseSchemas: partnerUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = partnerIdParam.parse(request.params);
      const data = updatePartnerSchema.parse(request.body);
      const before = await loadPartner(fastify, id);

      if (data.slug && data.slug !== before.slug) {
        const clash = await findPartnerBySlug(fastify, data.slug);
        if (clash) conflict('A partner with this slug already exists');
      }
      if (data.parentId !== undefined) {
        await assertParentIsUsable(fastify, id, data.parentId);
      }

      const partner = await updatePartner(fastify, id, data);

      auditLog(fastify, {
        action: AuditAction.PARTNER_UPDATED,
        actor: buildAuditActor(request),
        target: { type: 'partner', id, name: partner.name },
        changes: {
          before: { name: before.name, slug: before.slug, parentId: before.parentId },
          after: { name: partner.name, slug: partner.slug, parentId: partner.parentId },
        },
        result: 'success',
      });

      return reply.send(partner);
    }
  );

  fastify.delete(
    '/v1/admin/partners/:id',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerIdParam }),
        operationId: 'deletePartner',
        summary: 'Delete a partner',
        description:
          'Deletes a partner that has no sub-dealers, organizations or allocated devices; otherwise fails with 400 naming the blocker. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: { 204: { description: 'Partner deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = partnerIdParam.parse(request.params);
      const partner = await loadPartner(fastify, id);

      // Checked here rather than left to the foreign keys, so the answer says
      // which of the three reasons it is.
      const { children, organizations, allocated } = await partnerDeleteBlockers(fastify, id);
      if (children > 0) badRequest(`This partner still has ${children} sub-dealer(s)`);
      if (organizations > 0) badRequest(`This partner still has ${organizations} organisation(s)`);
      if (allocated > 0) badRequest(`This partner still has ${allocated} allocated device(s)`);

      await deletePartner(fastify, id);

      auditLog(fastify, {
        action: AuditAction.PARTNER_DELETED,
        actor: buildAuditActor(request),
        target: { type: 'partner', id, name: partner.name },
        result: 'success',
      });

      return reply.code(204).send();
    }
  );
}
