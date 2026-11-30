import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import { hasOwnSensors, mappingSensors } from '../../../services/sensors/unit/index.js';
import { findUnitSensors } from '../../../services/vehicles/unitSensors/read.js';
import {
  loadSensorVehicle,
  type SensorVehicle,
} from '../../../services/vehicles/unitSensors/vehicle.js';
import { presentSensor } from './helpers.js';
import { presentMappingSensor } from './mappingList.js';
import { sensorListResponses, vehicleParam } from './schemas.js';

/** The unit's list as listVehicleSensors answers it: its own, or the shared mapping's. */
export async function listUnitSensors(fastify: FastifyInstance, vehicle: SensorVehicle) {
  const sensors = await findUnitSensors(fastify, vehicle.id);
  if (hasOwnSensors({ ownSensors: vehicle.ownSensors, sensors })) {
    return { data: sensors.map(presentSensor), fromSensors: true, source: 'unit' as const };
  }
  const drafts = await mappingSensors(fastify, vehicle);
  const at = new Date().toISOString();
  return {
    data: (drafts ?? []).map((draft) => presentMappingSensor(draft, vehicle.id, at)),
    fromSensors: drafts !== null,
    source: 'mapping' as const,
  };
}

export default async function sensorReadRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/vehicles/:id/sensors',
    {
      schema: {
        ...requestSchemas({ params: vehicleParam }),
        operationId: 'listVehicleSensors',
        summary: "List a unit's sensors",
        description:
          "Returns the unit's sensors (#110): fixed type, name, parameter or formula, unit, calculation table, bounds, range, validator, display flags, and the normalized channel each fills. A unit nobody has edited reads the shared tracker mapping (`source: mapping`); its list is written out from that mapping on every read and never stored, with ids of the form `mapping:<name>`. The first sensor write that succeeds gives the unit its own list (`source: unit`), which later mapping changes no longer reach; a refused write leaves it on the mapping. An own list may be empty: that unit reads no sensors until one is added or it goes back to the mapping (resetVehicleSensors). `fromSensors` is false when the mapping cannot be written as a list without changing a reading; the list is then empty and read-only. Never writes. Any role with access to the vehicle; 404 otherwise.",
        tags: ['vehicles'],
        response: sensorListResponses.response,
      },
      config: { responseSchemas: sensorListResponses.check },
    },
    async (request) => {
      const { id } = vehicleParam.parse(request.params);
      return listUnitSensors(
        fastify,
        await loadSensorVehicle(fastify, request, requireOrganizationId(request), id)
      );
    }
  );
}
