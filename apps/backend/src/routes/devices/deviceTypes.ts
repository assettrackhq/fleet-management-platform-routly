import type { FastifyInstance } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import {
  createDeviceType,
  findDeviceType,
  listDeviceTypes,
  updateDeviceType,
} from '../../services/devices/deviceTypes.js';
import { notFound } from '../../utils/httpErrors.js';
import { presentDeviceType } from './present.js';
import {
  createDeviceTypeBody,
  deviceTypeListResponses,
  deviceTypeSavedResponses,
  idParam,
  updateDeviceTypeBody,
} from './schemas.js';

/**
 * The device type catalogue (#109). One list for every organization, kept by
 * a SUPER_ADMIN from the admin console; anyone signed in may read it, since
 * a type says what properties a device has, not what any device holds.
 */
export default async function deviceTypeRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/device-types',
    {
      schema: {
        operationId: 'listDeviceTypes',
        summary: 'List device types',
        description:
          'Returns the device type catalogue, ordered by vendor and model, each with its property schema (the properties a device of that type carries) and known message parameters. The same for every organization. Any authenticated role.',
        tags: ['devices'],
        response: deviceTypeListResponses.response,
      },
      config: { responseSchemas: deviceTypeListResponses.check },
    },
    async () => {
      const types = await listDeviceTypes(fastify);
      return { data: types.map(presentDeviceType) };
    }
  );

  fastify.post(
    '/v1/device-types',
    {
      preHandler: [fastify.requireSuperAdmin],
      schema: {
        ...requestSchemas({ body: createDeviceTypeBody }),
        operationId: 'createDeviceType',
        summary: 'Add a device type',
        description:
          'Adds a type to the catalogue. Fails with 409 if one with the same vendor and model exists, 400 if the property schema is invalid (duplicate keys, an enum without options, a default of the wrong type, a default on a secret). Audited. Requires SUPER_ADMIN.',
        tags: ['devices'],
        response: deviceTypeSavedResponses.response,
      },
      config: { responseSchemas: deviceTypeSavedResponses.check },
    },
    async (request, reply) => {
      const body = createDeviceTypeBody.parse(request.body);
      const type = await createDeviceType(fastify, body);
      auditLog(fastify, {
        action: AuditAction.DEVICE_TYPE_SAVED,
        actor: buildAuditActor(request),
        target: { type: 'deviceType', id: type.id, name: `${type.vendor} ${type.model}` },
        changes: { after: body },
        result: 'success',
      });
      return reply.code(201).send(presentDeviceType(type));
    }
  );

  fastify.patch(
    '/v1/device-types/:id',
    {
      preHandler: [fastify.requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: idParam, body: updateDeviceTypeBody }),
        operationId: 'updateDeviceType',
        summary: 'Update a device type',
        description:
          "Changes a catalogue type; only the fields sent change. A new property schema applies to every device of the type: values of properties it no longer lists stop being returned, and a newly required property is enforced on a device's next property save. Audited. Requires SUPER_ADMIN.",
        tags: ['devices'],
        response: deviceTypeSavedResponses.response,
      },
      config: { responseSchemas: deviceTypeSavedResponses.check },
    },
    async (request) => {
      const { id } = idParam.parse(request.params);
      const body = updateDeviceTypeBody.parse(request.body);
      const before = await findDeviceType(fastify, id);
      if (!before) notFound('Device type not found');
      const type = await updateDeviceType(fastify, id, body);
      auditLog(fastify, {
        action: AuditAction.DEVICE_TYPE_SAVED,
        actor: buildAuditActor(request),
        target: { type: 'deviceType', id, name: `${type.vendor} ${type.model}` },
        changes: { before: { ...before }, after: body },
        result: 'success',
      });
      return presentDeviceType(type);
    }
  );
}
