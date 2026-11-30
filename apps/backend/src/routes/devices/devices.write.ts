import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { isAdminOrAbove, requireOrganizationId } from '../../plugins/tenant.js';
import { identWarnings } from '../../services/devices/identWarnings.js';
import {
  findDeviceInOrganization,
  type PlacedDevice,
  persistDevice,
} from '../../services/devices/registry.js';
import {
  assertPlacementFree,
  assertSecretsWritable,
  type DeviceWrite,
  nextColumns,
  resolveProperties,
} from '../../services/devices/write.js';
import { notFound } from '../../utils/httpErrors.js';
import { invalidateFleetListCache } from '../vehicles/cache.js';
import { presentDevice } from './present.js';
import { createDeviceBody, deviceSavedResponses, idParam, updateDeviceBody } from './schemas.js';

/** Saves tracker identity, attachment and sealed properties atomically. */
async function saveDevice(
  fastify: FastifyInstance,
  request: FastifyRequest,
  existing: PlacedDevice | null,
  body: DeviceWrite
) {
  const organizationId = requireOrganizationId(request);
  const next = nextColumns(body, existing);
  const { defs, properties, typeChanged } = await resolveProperties(
    fastify.prisma,
    body,
    existing,
    next.deviceTypeId
  );
  assertSecretsWritable(defs, body.secrets);
  await assertPlacementFree(fastify.prisma, organizationId, existing, next);

  const { vehicleId, ...columns } = next;
  const data = { ...columns, properties: properties as Prisma.InputJsonObject };
  const saved = await persistDevice(fastify, {
    organizationId,
    existing,
    data,
    vehicleId,
    secrets: body.secrets,
    defs,
    typeChanged,
    withSecrets: isAdminOrAbove(request),
  });

  await fastify.cache.delete('device-index:v2');
  await invalidateFleetListCache(fastify);

  const { secrets, ...changed } = body;
  auditLog(fastify, {
    action: existing ? AuditAction.DEVICE_UPDATED : AuditAction.DEVICE_CREATED,
    actor: buildAuditActor(request),
    target: { type: 'device', id: saved.id, name: saved.ident ?? undefined },
    changes: {
      ...(existing ? { before: { ...existing } } : {}),
      // Which secrets changed, never what they became.
      after: { ...changed, ...(secrets ? { secretsChanged: Object.keys(secrets) } : {}) },
    },
    result: 'success',
  });
  return {
    ...presentDevice(saved, request),
    warnings: await identWarnings(fastify, saved, existing),
  };
}

/** Creating and editing devices is an admin's: they carry the tracker's secrets. */
export default async function deviceWriteRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/v1/devices',
    {
      preHandler: [fastify.requireAdmin],
      schema: {
        ...requestSchemas({ body: createDeviceBody }),
        operationId: 'createDevice',
        summary: 'Add a device',
        description:
          "Registers a tracker, in stock or installed in a vehicle (vehicleId). Its properties start from the type's defaults and are validated against the type's schema (400 otherwise); secrets are sealed and never returned. Fails with 409 if the ident or providerDeviceId is used by another device, or the vehicle already has a device; 503 when a secret is sent and SECRETS_MASTER_KEY is not configured. Ingest resolves identity and attachment from this device. Audited. Requires ADMIN.",
        tags: ['devices'],
        response: deviceSavedResponses.response,
      },
      config: { responseSchemas: deviceSavedResponses.check },
    },
    async (request, reply) => {
      const body = createDeviceBody.parse(request.body);
      return reply.code(201).send(await saveDevice(fastify, request, null, body));
    }
  );

  fastify.patch(
    '/v1/devices/:id',
    {
      preHandler: [fastify.requireAdmin],
      schema: {
        ...requestSchemas({ params: idParam, body: updateDeviceBody }),
        operationId: 'updateDevice',
        summary: 'Update a device',
        description:
          "Changes a device; only the fields sent change and properties merge over the current ones (null clears one). Changing deviceTypeId resets properties to the new type's defaults and drops the old type's secrets, the password excepted. Moving it changes which vehicle receives its telemetry. Same 400/409/503 rules as createDevice. Audited. Requires ADMIN.",
        tags: ['devices'],
        response: deviceSavedResponses.response,
      },
      config: { responseSchemas: deviceSavedResponses.check },
    },
    async (request) => {
      const organizationId = requireOrganizationId(request);
      const { id } = idParam.parse(request.params);
      const body = updateDeviceBody.parse(request.body);
      const existing = await findDeviceInOrganization(fastify, organizationId, id);
      if (!existing) notFound('Device not found');
      return saveDevice(fastify, request, existing, body);
    }
  );
}
