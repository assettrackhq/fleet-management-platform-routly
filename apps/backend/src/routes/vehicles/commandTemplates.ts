import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { assertCommandScopes } from '../../lib/rbac/apiScopes.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { assertVehicle } from '../../services/vehicles/access.js';
import {
  createCommandTemplate,
  deleteCommandTemplate,
  listCommandTemplates,
  vehicleTrackerFamily,
} from '../../services/vehicles/commandTemplates.js';
import { forbidden, notFound } from '../../utils/httpErrors.js';
import { ADMIN_ONLY, commandParams, commandPayload } from './commands.schemas.js';
import {
  createTemplateResponses,
  listTemplatesResponses,
  presentTemplate,
  templateBody,
  templateParams,
} from './commandTemplates.schemas.js';

/**
 * Saved commands, per tracker family.
 *
 * A template belongs to the family of the vehicle it was saved from and is
 * offered only to vehicles of that family: raw device text means different
 * things on different trackers. Using one is an ordinary send, so the safety
 * rule, scopes and roles all apply to it unchanged.
 */
export default async function commandTemplateRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  fastify.get(
    '/v1/vehicles/:id/command-templates',
    {
      schema: {
        ...requestSchemas({ params: commandParams }),
        operationId: 'listVehicleCommandTemplates',
        summary: 'Saved commands that fit this vehicle’s tracker',
        description:
          'Templates saved from vehicles of the same tracker family, plus those that apply to ' +
          'any. Any role that can see the vehicle; `read` scope for an API credential.',
        tags: ['vehicles'],
        response: listTemplatesResponses.response,
      },
      config: { responseSchemas: listTemplatesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = commandParams.parse(request.params);
      await assertVehicle(fastify, request, organizationId, id);

      const templates = await listCommandTemplates(
        fastify,
        organizationId,
        await vehicleTrackerFamily(fastify, id)
      );
      return reply.send({ data: templates.map(presentTemplate) });
    }
  );

  fastify.post(
    '/v1/vehicles/:id/command-templates',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ params: commandParams, body: templateBody }),
        operationId: 'createVehicleCommandTemplate',
        summary: 'Save a command as a template',
        description:
          'Saves the command for this vehicle’s tracker family. The same role rules as sending ' +
          'it apply: ENGINE_STOP, REBOOT and CUSTOM need ADMIN. Requires MANAGER or above.',
        tags: ['vehicles'],
        response: createTemplateResponses.response,
      },
      config: { responseSchemas: createTemplateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = commandParams.parse(request.params);
      const { name, ...body } = templateBody.parse(request.body);
      assertCommandScopes(request, body.type);
      await assertVehicle(fastify, request, organizationId, id);

      const isAdmin = request.role === 'ADMIN' || request.role === 'SUPER_ADMIN';
      if (ADMIN_ONLY.includes(body.type) && !isAdmin) {
        forbidden(`${body.type} may only be saved by an administrator`);
      }

      const template = await createCommandTemplate(fastify, {
        organizationId,
        name,
        trackerType: await vehicleTrackerFamily(fastify, id),
        type: body.type,
        payload: commandPayload(body) as Prisma.InputJsonValue,
        ttlSeconds: body.ttlSeconds ?? null,
        createdById: request.userId ?? null,
      });
      return reply.status(201).send(presentTemplate(template));
    }
  );

  fastify.delete(
    '/v1/command-templates/:id',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ params: templateParams }),
        operationId: 'deleteCommandTemplate',
        summary: 'Delete a command template',
        description: 'Commands already sent from it are unaffected. Returns 204 with no body.',
        tags: ['vehicles'],
        response: { 204: { description: 'Template deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = templateParams.parse(request.params);
      const count = await deleteCommandTemplate(fastify, organizationId, id);
      if (count === 0) notFound('Template not found');
      return reply.code(204).send();
    }
  );
}
