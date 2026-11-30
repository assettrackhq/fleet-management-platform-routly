import type { FastifyInstance } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { assertReadable } from '../../../services/vehicles/unitSensors/validate.js';
import { loadSensorVehicle } from '../../../services/vehicles/unitSensors/vehicle.js';
import {
  createUnitSensor,
  deleteUnitSensor,
  updateUnitSensor,
} from '../../../services/vehicles/unitSensors/write.js';
import { afterSensorWrite, presentSensor } from './helpers.js';
import {
  createSensorBody,
  sensorParams,
  sensorResponses,
  updateSensorBody,
  vehicleParam,
} from './schemas.js';

/** Writing a unit's sensors is a manager's (the vehicles plugin's write hook). */
export default async function sensorWriteRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/v1/vehicles/:id/sensors',
    {
      schema: {
        ...requestSchemas({ params: vehicleParam, body: createSensorBody }),
        operationId: 'createVehicleSensor',
        summary: 'Add a sensor to a unit',
        description:
          "Adds a sensor of a fixed type. The first of a type (index 1) fills that type's channel — ignition for trips, fuel level for fuel reports, driver identification; later ones (tank 2, driver slot 2) are read by name. 400 for a formula that does not parse, a calculation table with fewer than two distinct points, or a validator that is not another sensor of this unit; 409 for a duplicate name, a second sensor of a single type, or a unit whose shared mapping cannot be written as a list. Applies to the next message ingested. Audited. Requires MANAGER.",
        tags: ['vehicles'],
        response: sensorResponses.response,
      },
      config: { responseSchemas: sensorResponses.check },
    },
    async (request, reply) => {
      const { id } = vehicleParam.parse(request.params);
      const parsed = createSensorBody.parse(request.body);
      const vehicle = await loadSensorVehicle(fastify, request, requireOrganizationId(request), id);
      assertReadable(parsed.type, parsed);
      const { sensor, body } = await createUnitSensor(fastify, vehicle, parsed);

      await afterSensorWrite(fastify);
      auditLog(fastify, {
        action: AuditAction.SENSOR_SAVED,
        actor: buildAuditActor(request),
        target: { type: 'sensor', id: sensor.id, name: sensor.name },
        changes: { after: { vehicleId: id, ...body } },
        result: 'success',
      });
      return reply.code(201).send(presentSensor(sensor));
    }
  );

  fastify.patch(
    '/v1/vehicles/:id/sensors/:sensorId',
    {
      schema: {
        ...requestSchemas({ params: sensorParams, body: updateSensorBody }),
        operationId: 'updateVehicleSensor',
        summary: "Change a unit's sensor",
        description:
          'Changes a sensor; only the fields sent change, and the type never does. Same 400 and 409 rules as createVehicleSensor; a refused edit leaves a unit on the shared mapping there. Applies to the next message ingested. Audited. Requires MANAGER.',
        tags: ['vehicles'],
        response: sensorResponses.response,
      },
      config: { responseSchemas: sensorResponses.check },
    },
    async (request) => {
      const params = sensorParams.parse(request.params);
      const { id } = params;
      const parsed = updateSensorBody.parse(request.body);
      const vehicle = await loadSensorVehicle(fastify, request, requireOrganizationId(request), id);
      const { sensor, existing, body } = await updateUnitSensor(
        fastify,
        vehicle,
        params.sensorId,
        parsed
      );

      await afterSensorWrite(fastify);
      auditLog(fastify, {
        action: AuditAction.SENSOR_SAVED,
        actor: buildAuditActor(request),
        target: { type: 'sensor', id: sensor.id, name: sensor.name },
        changes: { before: { ...existing }, after: body },
        result: 'success',
      });
      return presentSensor(sensor);
    }
  );

  fastify.delete(
    '/v1/vehicles/:id/sensors/:sensorId',
    {
      schema: {
        ...requestSchemas({ params: sensorParams }),
        operationId: 'deleteVehicleSensor',
        summary: "Remove a unit's sensor",
        description:
          "Removes a sensor. Sensors it validated lose their validator. Removing a channel's sensor (ignition, fuel level…) leaves that channel empty from the next message on. Removing the last one leaves the unit an own, empty list that reads nothing; resetVehicleSensors puts it back on the shared mapping. A 404 for a sensor the unit does not have leaves a unit on the shared mapping there. Audited. Requires MANAGER. Returns 204.",
        tags: ['vehicles'],
        response: { 204: { description: 'Sensor removed' } },
      },
    },
    async (request, reply) => {
      const params = sensorParams.parse(request.params);
      const { id } = params;
      const vehicle = await loadSensorVehicle(fastify, request, requireOrganizationId(request), id);
      const existing = await deleteUnitSensor(fastify, vehicle, params.sensorId);

      await afterSensorWrite(fastify);
      auditLog(fastify, {
        action: AuditAction.SENSOR_DELETED,
        actor: buildAuditActor(request),
        target: { type: 'sensor', id: existing.id, name: existing.name },
        changes: { before: { ...existing } },
        result: 'success',
      });
      return reply.status(204).send();
    }
  );
}
