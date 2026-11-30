import { CreateCustomFieldSchema } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { createDefinition, listDefinitions } from '../../services/customFields/definitions.js';
import mutations from './mutations.js';
import { createResponses, entityQuery, listResponses } from './schemas.js';

export default async function customFieldRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.requireTenant);
  app.addHook('preHandler', app.requireManagerForWrites);
  app.get(
    '/v1/custom-fields',
    {
      schema: {
        ...requestSchemas({ query: entityQuery }),
        operationId: 'listCustomFields',
        summary: 'List vehicle custom fields',
        description:
          'Returns organisation definitions in position order. Available to any organisation member; requires read API scope.',
        tags: ['custom-fields'],
        response: listResponses.response,
      },
      config: { responseSchemas: listResponses.check },
    },
    async (request) => {
      const organizationId = requireOrganizationId(request);
      const { entity } = entityQuery.parse(request.query);
      return { data: await listDefinitions(app, organizationId, entity) };
    }
  );
  app.post(
    '/v1/custom-fields',
    {
      schema: {
        ...requestSchemas({ body: CreateCustomFieldSchema, query: entityQuery }),
        operationId: 'createCustomField',
        summary: 'Create a vehicle custom field',
        description:
          'Creates an immutable key and type for this organisation. Requires MANAGER or above and write API scope. SELECT options must be non-empty and unique.',
        tags: ['custom-fields'],
        response: createResponses.response,
      },
      config: { responseSchemas: createResponses.check },
    },
    async (request, reply) => {
      const organizationId = requireOrganizationId(request);
      const data = CreateCustomFieldSchema.parse(request.body);
      entityQuery.parse(request.query);
      const row = await createDefinition(app, organizationId, data);
      return reply.code(201).send(row);
    }
  );
  await app.register(mutations);
}
