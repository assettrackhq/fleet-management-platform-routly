import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { assertGroup } from '../../services/maintenance/access.js';
import {
  createTemplate,
  deleteTemplate,
  findTemplate,
  listTemplates,
  updateTemplate,
} from '../../services/maintenance/templateStore.js';
import { notFound } from '../../utils/httpErrors.js';
import {
  templateListResponses,
  templateResponses,
  templateUpdateResponses,
} from './responses.templates.js';
import { templateBody, templateIdParam, templatePatchBody } from './schemas.js';
import { presentTemplate, templateStorage } from './templates.helpers.js';

/**
 * Reusable plan shapes.
 *
 * A template is bulk creation with a memory: applying it stamps
 * `sourceTemplateId` on the plans (`templates.apply.ts`), and editing the
 * template can propagate the shared fields to the plans that still follow it.
 * A plan whose intervals were hand-tuned afterwards keeps them — propagation
 * only touches plans whose shared fields still match the template's old
 * values, so a manual override is never silently reverted. Deleting a
 * template detaches its plans rather than orphaning them.
 */
export default async function maintenanceTemplateRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/maintenance/templates',
    {
      preHandler: fastify.requireManager,
      schema: {
        operationId: 'listMaintenanceTemplates',
        summary: 'List maintenance plan templates',
        description:
          "Lists the organization's reusable service plan shapes, by name, with the group each is bound to. Requires MANAGER role or above.",
        tags: ['maintenance'],
        response: templateListResponses.response,
      },
      config: { responseSchemas: templateListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const rows = await listTemplates(fastify, organizationId);
      return reply.send({ data: rows.map(presentTemplate) });
    }
  );

  fastify.post(
    '/v1/maintenance/templates',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ body: templateBody }),
        operationId: 'createMaintenanceTemplate',
        summary: 'Create a maintenance plan template',
        description:
          'Creates a reusable service plan shape (name, intervals, lead values, enabled flag), optionally bound to a group. Creates no plans; apply it with applyMaintenanceTemplate. Audited. Requires MANAGER role or above. Returns the template with status 201.',
        tags: ['maintenance'],
        response: templateResponses.response,
      },
      config: { responseSchemas: templateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const body = templateBody.parse(request.body);
      await assertGroup(fastify, organizationId, body.groupId);

      const row = await createTemplate(fastify, {
        ...templateStorage(body),
        name: body.name,
        organizationId,
        groupId: body.groupId ?? null,
      });

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_PLAN_CREATED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-template', id: row.id, name: row.name },
        result: 'success',
      });
      return reply.status(201).send(presentTemplate(row));
    }
  );

  fastify.patch(
    '/v1/maintenance/templates/:id',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ params: templateIdParam, body: templatePatchBody }),
        operationId: 'updateMaintenanceTemplate',
        summary: 'Update a maintenance plan template',
        description:
          'Partially updates a template, its group included. With propagate: true the changed fields also move to the plans made from it, except where a plan was hand-tuned away from the old value, and a trailer never takes an engine-hours interval; an interval switched on there starts counting now. Audited. Requires MANAGER role or above. Returns the template.',
        tags: ['maintenance'],
        response: templateUpdateResponses.response,
      },
      config: { responseSchemas: templateUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = templateIdParam.parse(request.params);
      const body = templatePatchBody.parse(request.body);

      const existing = await findTemplate(fastify, organizationId, id);
      if (!existing) notFound('Template not found');
      await assertGroup(fastify, organizationId, body.groupId);

      const patch = templateStorage(body);
      const row = await updateTemplate(
        fastify,
        id,
        { ...patch, ...(body.groupId !== undefined ? { groupId: body.groupId } : {}) },
        body.propagate ? { before: existing, patch } : undefined
      );

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_PLAN_UPDATED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-template', id, name: row.name },
        result: 'success',
      });
      return reply.send(presentTemplate(row));
    }
  );

  fastify.delete(
    '/v1/maintenance/templates/:id',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ params: templateIdParam }),
        operationId: 'deleteMaintenanceTemplate',
        summary: 'Delete a maintenance plan template',
        description:
          'Deletes a template. The plans made from it stay, detached. Audited. Requires MANAGER role or above. Returns 204.',
        tags: ['maintenance'],
        response: { 204: { description: 'Template deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = templateIdParam.parse(request.params);

      const existing = await findTemplate(fastify, organizationId, id);
      if (!existing) notFound('Template not found');

      await deleteTemplate(fastify, id);

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_PLAN_DELETED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-template', id, name: existing.name },
        result: 'success',
      });
      return reply.status(204).send();
    }
  );
}
