import { CAPTURABLE_SENSOR_TYPES, type SensorType } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { responseSchemas } from '../../lib/openapi/response.js';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { sensorRowsByVehicle } from '../../services/sensors/statistics/units.js';
import { listVehicleIds } from '../../services/vehicles/lookup.js';

const sensorTypesResponses = responseSchemas({
  200: z.looseObject({
    data: z.array(
      z.looseObject({
        type: z.enum(CAPTURABLE_SENSOR_TYPES).describe('Sensor type.'),
        units: z.number().int().describe('How many of the units carry a sensor of this type.'),
      })
    ),
  }),
});

/**
 * GET /v1/admin/sensor-types — the sensor types the organisation's units
 * carry, for an event type's Output tab to offer (#267): a type no unit has
 * would only ever capture null. Each unit is read the way the resolver reads
 * it, its own sensor list or its mapping's. Only number and on/off types,
 * the ones a value can be captured from.
 */
export default async function adminSensorTypesRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/admin/sensor-types',
    {
      preHandler: [fastify.requireAdmin],
      schema: {
        operationId: 'listAdminSensorTypes',
        summary: 'List the sensor types the units carry',
        description:
          "Lists the sensor types (numbers and on/off; text sensors are left out) that at least one of the organization's units carries, its own sensors or its mapping's, with how many units carry each, in catalogue order. A user restricted to some vehicles counts only those. Requires ADMIN role or higher.",
        tags: ['admin', 'event-types'],
        response: sensorTypesResponses.response,
      },
      config: { responseSchemas: sensorTypesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const accessible = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
      const vehicleIds = await listVehicleIds(fastify, organizationId, accessible ?? undefined);
      const units = await sensorRowsByVehicle(fastify, vehicleIds);

      const counts = new Map<SensorType, number>();
      // A built-in field its mapping fills counts as carried, sensor or not (#324).
      for (const { rows, builtIn } of units.values()) {
        for (const type of new Set([...rows.map((row) => row.type), ...builtIn])) {
          counts.set(type as SensorType, (counts.get(type as SensorType) ?? 0) + 1);
        }
      }
      const data = CAPTURABLE_SENSOR_TYPES.filter((type) => counts.has(type)).map((type) => ({
        type,
        units: counts.get(type) ?? 0,
      }));
      return reply.send({ data });
    }
  );
}
