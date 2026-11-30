import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { assertRecord } from '../../services/maintenance/access.js';
import { getRecord } from '../../services/maintenance/journal.js';
import { notFound } from '../../utils/httpErrors.js';
import { presentRecord } from './present.js';
import { recordGetResponses } from './responses.js';
import { recordIdParam } from './schemas.js';

/**
 * One journal row on its own: what the record page and a pasted panel link
 * open when the row is not on the page of the journal already loaded.
 * Reading is open to whoever can see the vehicle, as the journal is.
 */
export default async function maintenanceRecordReadRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/maintenance/records/:id',
    {
      schema: {
        ...requestSchemas({ params: recordIdParam }),
        operationId: 'getMaintenanceRecord',
        summary: 'Get a maintenance record',
        description:
          'Returns one service record with its parts, labour and attachment list. 404 when the record is missing, belongs to another organization, or sits on a vehicle the caller cannot access.',
        tags: ['maintenance'],
        response: recordGetResponses.response,
      },
      config: { responseSchemas: recordGetResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = recordIdParam.parse(request.params);
      // The tenant and vehicle guard first; the full row only once it passes.
      await assertRecord(fastify, request, organizationId, id);
      const record = await getRecord(fastify, id);
      if (!record) notFound('Service record not found');
      return reply.send(presentRecord(record));
    }
  );
}
