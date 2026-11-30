import type { FastifyInstance } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { returnToMapping } from '../../../services/sensors/unit/index.js';
import { loadSensorVehicle } from '../../../services/vehicles/unitSensors/vehicle.js';
import { invalidateFleetListCache } from '../cache.js';
import { listUnitSensors } from './read.js';
import { sensorListResponses, vehicleParam } from './schemas.js';

/** Back to the shared tracker mapping (#193): a manager's deliberate action. */
export default async function sensorResetRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/v1/vehicles/:id/sensors/reset',
    {
      schema: {
        ...requestSchemas({ params: vehicleParam }),
        operationId: 'resetVehicleSensors',
        summary: 'Put a unit back on the shared tracker mapping',
        description:
          "Removes the unit's own sensor list, empty or not, and puts it back on the shared tracker mapping: from the next message it reads what a unit of its tracker family reads before anyone edits it, and later changes to the mapping reach it. The unit's mapping is reset to its tracker family's preset (the default mapping without one), so its old list does not live on in it. Removing a unit's last sensor does not do this; it leaves an own, empty list. A unit already on the mapping is left as it is. Returns the list as listVehicleSensors does. Audited. Requires MANAGER.",
        tags: ['vehicles'],
        response: sensorListResponses.response,
      },
      config: { responseSchemas: sensorListResponses.check },
    },
    async (request) => {
      const { id } = vehicleParam.parse(request.params);
      const vehicle = await loadSensorVehicle(fastify, request, requireOrganizationId(request), id);
      const removed = await returnToMapping(fastify, vehicle);

      if (removed !== null) {
        await invalidateFleetListCache(fastify);
        auditLog(fastify, {
          action: AuditAction.SENSOR_DELETED,
          actor: buildAuditActor(request),
          target: { type: 'vehicle', id, name: 'sensor list' },
          changes: {
            before: { source: 'unit', sensors: removed },
            after: { source: 'mapping' },
          },
          result: 'success',
        });
      }
      return listUnitSensors(
        fastify,
        await loadSensorVehicle(fastify, request, requireOrganizationId(request), id)
      );
    }
  );
}
