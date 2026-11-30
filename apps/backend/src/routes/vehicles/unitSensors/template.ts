import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { findSensorTemplate } from '../../../services/vehicles/unitSensors/template.js';
import { assertReadable } from '../../../services/vehicles/unitSensors/validate.js';
import { loadSensorVehicle } from '../../../services/vehicles/unitSensors/vehicle.js';
import { applySensorTemplate } from '../../../services/vehicles/unitSensors/write.js';
import { badRequest } from '../../../utils/httpErrors.js';
import { afterSensorWrite, presentSensor } from './helpers.js';
import { sensorListResponses, vehicleParam } from './schemas.js';

const applyTemplateBody = z.object({
  deviceTypeId: z
    .string()
    .min(1)
    .optional()
    .describe("The device type whose template to apply; the unit's device's type when absent."),
  replace: z
    .boolean()
    .default(false)
    .describe("Remove the unit's sensors first; otherwise the template's are added beside them."),
});

/**
 * A device type's template, applied (#110): it creates the unit's sensors and
 * is done. The rows are the unit's own from then on — editing them does not
 * touch the template, and editing the template does not touch them.
 */
export default async function sensorTemplateRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/v1/vehicles/:id/sensors/apply-template',
    {
      schema: {
        ...requestSchemas({ params: vehicleParam, body: applyTemplateBody }),
        operationId: 'applyVehicleSensorTemplate',
        summary: "Create a unit's sensors from a device type's template",
        description:
          "Creates the sensors of a device type's template on the unit, in template order, with validators resolved by name. With `replace` the unit's sensors are removed first. 400 when there is no template, a validator names no sensor, or a sensor would not read; 409 for a name the unit already has or a second sensor of a single type. Later edits to the unit's sensors do not change the template. Audited. Requires MANAGER.",
        tags: ['vehicles'],
        response: sensorListResponses.response,
      },
      config: { responseSchemas: sensorListResponses.check },
    },
    async (request) => {
      const { id } = vehicleParam.parse(request.params);
      const body = applyTemplateBody.parse(request.body ?? {});
      const vehicle = await loadSensorVehicle(fastify, request, requireOrganizationId(request), id);
      const { type, entries } = await findSensorTemplate(fastify, id, body.deviceTypeId);
      for (const entry of entries) {
        assertReadable(entry.type, entry);
        if (entry.validator === entry.name) badRequest(`${entry.name} cannot validate itself`);
      }

      const sensors = await applySensorTemplate(fastify, vehicle, entries, body.replace);

      await afterSensorWrite(fastify);
      auditLog(fastify, {
        action: AuditAction.SENSOR_SAVED,
        actor: buildAuditActor(request),
        target: { type: 'vehicle', id, name: `${type.vendor} ${type.model} template` },
        changes: {
          after: {
            deviceTypeId: type.id,
            replace: body.replace,
            sensors: entries.map((e) => e.name),
          },
        },
        result: 'success',
      });
      return { data: sensors.map(presentSensor), fromSensors: true, source: 'unit' as const };
    }
  );
}
