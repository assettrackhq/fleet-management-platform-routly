import type { FastifyInstance } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { isAdminOrAbove, requireOrganizationId } from '../../plugins/tenant.js';
import { findGrantedDevice, listDevices } from '../../services/devices/registry.js';
import { notFound } from '../../utils/httpErrors.js';
import { presentDevice } from './present.js';
import { deviceListResponses, deviceResponses, idParam, listDevicesQuery } from './schemas.js';

/**
 * Reading the device registry. Anyone in the organization may, within their
 * vehicle grant: a restricted caller sees only the devices installed in vehicles
 * they can access, and no in-stock device. The SIM is a manager's to see and
 * which secrets are set an admin's. No role reads a secret's value: it is never
 * returned.
 */
export default async function deviceReadRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/devices',
    {
      schema: {
        ...requestSchemas({ query: listDevicesQuery }),
        operationId: 'listDevices',
        summary: 'List devices',
        description:
          "Returns the organization's trackers with their type and property values, optionally only the one in a vehicle or only those in stock. phone is MANAGER and above; secrets lists which secrets are set (never their values) for ADMIN and is empty otherwise. Any role in the organization; a caller restricted by vehicle grants sees only devices installed in vehicles they can access and no in-stock device, so a vehicleId outside the grant yields an empty list.",
        tags: ['devices'],
        response: deviceListResponses.response,
      },
      config: { responseSchemas: deviceListResponses.check },
    },
    async (request) => {
      const organizationId = requireOrganizationId(request);
      const query = listDevicesQuery.parse(request.query);
      const devices = await listDevices(
        fastify,
        request,
        organizationId,
        query,
        isAdminOrAbove(request)
      );
      return { data: devices.map((device) => presentDevice(device, request)) };
    }
  );

  fastify.get(
    '/v1/devices/:id',
    {
      schema: {
        ...requestSchemas({ params: idParam }),
        operationId: 'getDevice',
        summary: 'Get a device',
        description:
          'Returns one tracker of the organization, as listDevices does. 404 if it is not in the organization, or, for a caller restricted by vehicle grants, not installed in a vehicle they can access. Any role in the organization.',
        tags: ['devices'],
        response: deviceResponses.response,
      },
      config: { responseSchemas: deviceResponses.check },
    },
    async (request) => {
      const organizationId = requireOrganizationId(request);
      const { id } = idParam.parse(request.params);
      const device = await findGrantedDevice(
        fastify,
        request,
        organizationId,
        id,
        isAdminOrAbove(request)
      );
      if (!device) notFound('Device not found');
      return presentDevice(device, request);
    }
  );
}
