import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { sensorReader } from '../../../services/sensors/index.js';
import { listMappingRungs, saveSensorMapping } from '../../../services/sensors/mappingStore.js';
import { invalidateMappings } from '../../../services/sensors/mappings.js';
import type { NormalizedMessage } from '../../../types/index.js';
import { badRequest } from '../../../utils/httpErrors.js';
import {
  previewBody,
  saveBody,
  sensorMappingPreviewResponses,
  sensorMappingSaveResponses,
  sensorMappingsListResponses,
  TRACKER_TYPES,
  trackerParam,
} from './schemas.js';

/**
 * What a tracker family's parameters are called.
 *
 * Editing this is how `io_239` becomes `$pto` — see services/sensors for how
 * the three rungs resolve. The preview endpoint exists because the alternative
 * is finding out from an empty report a week later: a mapping is written
 * against a device's documentation and the documentation is often wrong.
 */
export default async function sensorMappingRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/admin/sensor-mappings',
    {
      preHandler: [fastify.requireAdmin],
      schema: {
        operationId: 'listSensorMappings',
        summary: 'List sensor mappings',
        description:
          'Returns, for every tracker family, the system mapping and the mapping of the current organization. Requires ADMIN role or higher.',
        tags: ['admin'],
        response: sensorMappingsListResponses.response,
      },
      config: { responseSchemas: sensorMappingsListResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);

      const rows = await listMappingRungs(fastify, organizationId);

      return reply.send({
        data: TRACKER_TYPES.map((trackerType) => ({
          trackerType,
          system: rows.find((r) => r.trackerType === trackerType && r.organizationId === null),
          organization: rows.find(
            (r) => r.trackerType === trackerType && r.organizationId !== null
          ),
        })),
      });
    }
  );

  fastify.put(
    '/v1/admin/sensor-mappings/:trackerType',
    {
      preHandler: [fastify.requireAdmin],
      schema: {
        ...requestSchemas({ params: trackerParam, body: saveBody }),
        operationId: 'saveSensorMapping',
        summary: 'Save a sensor mapping',
        description:
          'Creates or replaces the sensor definitions of one tracker family for the current organization, or for everyone when system is true (SUPER_ADMIN only). Clears the ingestion mapping cache so the next message uses it. Requires ADMIN role or higher.',
        tags: ['admin'],
        response: sensorMappingSaveResponses.response,
      },
      config: { responseSchemas: sensorMappingSaveResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { trackerType } = trackerParam.parse(request.params);
      const body = saveBody.parse(request.body);

      if (body.system && request.role !== 'SUPER_ADMIN') {
        badRequest('Editing the system mapping requires a super admin');
      }

      const scope = body.system ? null : organizationId;

      const saved = await saveSensorMapping(fastify, scope, trackerType, body.definitions);

      // Ingestion reads these through a ten-minute cache, and an operator who
      // saves a correction expects the next message to use it.
      await invalidateMappings(fastify);

      return reply.send(saved);
    }
  );

  /**
   * The mapping applied to one raw message, so an operator sees the values
   * before saving rather than a week of empty intervals afterwards.
   */
  fastify.post(
    '/v1/admin/sensor-mappings/preview',
    {
      preHandler: [fastify.requireAdmin],
      schema: {
        ...requestSchemas({ body: previewBody }),
        operationId: 'previewSensorMapping',
        summary: 'Preview a sensor mapping',
        description:
          'Applies sensor definitions to one raw tracker message and returns the value each sensor reads, without saving anything. Requires ADMIN role or higher.',
        tags: ['admin'],
        response: sensorMappingPreviewResponses.response,
      },
      config: { responseSchemas: sensorMappingPreviewResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const body = previewBody.parse(request.body);

      // Only `rawData` matters: every definition reads the open half. The typed
      // channels are left null so a mapping that silently falls through to one
      // is visible as null here rather than as a plausible number.
      const message = { rawData: body.rawData } as unknown as NormalizedMessage;
      const reader = sensorReader(message, body.definitions);

      return reply.send({
        data: Object.keys(body.definitions).map((name) => ({
          name,
          value: reader.read(name),
        })),
      });
    }
  );
}
