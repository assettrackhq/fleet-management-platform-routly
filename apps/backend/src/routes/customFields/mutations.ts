import { UpdateCustomFieldSchema } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { deleteDefinition, updateDefinition } from '../../services/customFields/definitions.js';
import { invalidateFleetListCache } from '../vehicles/cache.js';
import { idParams, updateResponses } from './schemas.js';

export default async function mutations(app: FastifyInstance) {
  app.patch(
    '/v1/custom-fields/:id',
    {
      schema: {
        ...requestSchemas({ body: UpdateCustomFieldSchema, params: idParams }),
        operationId: 'updateCustomField',
        summary: 'Update a vehicle custom field',
        description:
          'Changes label, required, options or position. Key and type are immutable. Removing an option in use returns 409 with the number of affected vehicles. Requires MANAGER or above and write API scope.',
        tags: ['custom-fields'],
        response: updateResponses.response,
      },
      config: { responseSchemas: updateResponses.check },
    },
    async (request) => {
      const organizationId = requireOrganizationId(request);
      const { id } = idParams.parse(request.params);
      const patch = UpdateCustomFieldSchema.parse(request.body);
      return updateDefinition(app, organizationId, id, patch);
    }
  );
  app.delete(
    '/v1/custom-fields/:id',
    {
      schema: {
        ...requestSchemas({ params: idParams }),
        operationId: 'deleteCustomField',
        summary: 'Delete a vehicle custom field',
        description:
          'Deletes the definition and strips its values from every organisation vehicle in one transaction. Requires MANAGER or above and write API scope.',
        tags: ['custom-fields'],
        response: { 204: { description: 'Definition and its vehicle values removed' } },
      },
    },
    async (request, reply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = idParams.parse(request.params);
      await deleteDefinition(app, organizationId, id);
      await invalidateFleetListCache(app);
      return reply.code(204).send();
    }
  );
}
