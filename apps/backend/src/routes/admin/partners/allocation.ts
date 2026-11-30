import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import {
  allocatePoolDevice,
  deallocatePoolDevice,
  findAllocatedPoolDevice,
  findAllocationTarget,
  findGroupInOrganization,
  findPoolDevice,
} from '../../../services/partners/pool.js';
import { ancestry } from '../../../services/partners/tree.js';
import { badRequest, conflict, notFound } from '../../../utils/httpErrors.js';
import { allocateDeviceResponses, deallocateDeviceResponses } from './responses.js';
import { allocateSchema, partnerDeviceParam } from './schemas.js';

export function registerPartnerAllocationRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  fastify.post(
    '/v1/admin/partners/:id/devices/:deviceId/allocate',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerDeviceParam, body: allocateSchema }),
        operationId: 'allocatePartnerDevice',
        summary: 'Allocate a device to an organization',
        description:
          'Creates a vehicle bound to a free pool device inside a customer organization and marks the device allocated. Fails with 409 if the device is already allocated or its identifier is held by another vehicle. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: allocateDeviceResponses.response,
      },
      config: { responseSchemas: allocateDeviceResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id, deviceId } = partnerDeviceParam.parse(request.params);
      const data = allocateSchema.parse(request.body);

      const device = await findPoolDevice(fastify, id, deviceId);
      if (!device) notFound('Device not found in this partner’s pool');
      if (device.organizationId) conflict('This device is already allocated');
      if (!device.ident) {
        badRequest('This device has no identifier yet, so telemetry could not be matched to it');
      }

      const organization = await findAllocationTarget(fastify, data.organizationId);
      if (!organization) badRequest('Organization not found');

      // The customer has to belong to this partner or to one below it. An
      // integrator may allocate into a sub-dealer's customer; nobody may
      // allocate sideways into another integrator's book.
      const chain = await ancestry(fastify, organization.partnerId ?? '');
      if (!organization.partnerId || !chain.some((node) => node.id === id)) {
        badRequest('That organisation does not belong to this partner');
      }

      if (data.groupId) {
        const group = await findGroupInOrganization(fastify, data.groupId, organization.id);
        if (!group) badRequest('Group not found in that organisation');
      }

      const { vehicle, allocated } = await allocatePoolDevice(
        fastify,
        { id: device.id },
        organization.id,
        data
      );

      // The ingest path matches an arriving message to a vehicle through this
      // cache; a freshly allocated device would otherwise stay unattributed
      // until the index next expired.
      await fastify.cache.delete('device-index:v2');

      auditLog(fastify, {
        action: AuditAction.DEVICE_ALLOCATED,
        actor: buildAuditActor(request),
        target: {
          type: 'partnerDevice',
          id: device.id,
          name: device.name ?? device.ident ?? undefined,
        },
        changes: {
          after: {
            partnerId: id,
            organizationId: organization.id,
            organizationName: organization.name,
            vehicleId: vehicle.id,
            ident: device.ident,
          },
        },
        result: 'success',
      });

      return reply.code(201).send({ device: allocated, vehicle });
    }
  );

  fastify.post(
    '/v1/admin/partners/:id/devices/:deviceId/deallocate',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: partnerDeviceParam }),
        operationId: 'deallocatePartnerDevice',
        summary: 'Return a device to the pool',
        description:
          'Frees an allocated device and deactivates its vehicle, keeping history but releasing the identifiers for the next customer. Fails with 400 if the device is not allocated. Requires SUPER_ADMIN role.',
        tags: ['admin', 'partners'],
        response: deallocateDeviceResponses.response,
      },
      config: { responseSchemas: deallocateDeviceResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id, deviceId } = partnerDeviceParam.parse(request.params);

      const device = await findAllocatedPoolDevice(fastify, id, deviceId);
      if (!device) notFound('Device not found in this partner’s pool');
      if (!device.vehicleId) badRequest('This device is not allocated');

      const vehicleId = device.vehicleId;

      await deallocatePoolDevice(fastify, device.id, vehicleId);

      await fastify.cache.delete('device-index:v2');

      auditLog(fastify, {
        action: AuditAction.DEVICE_DEALLOCATED,
        actor: buildAuditActor(request),
        target: {
          type: 'partnerDevice',
          id: device.id,
          name: device.name ?? device.ident ?? undefined,
        },
        changes: {
          before: {
            organizationId: device.organization?.id,
            organizationName: device.organization?.name,
            vehicleId,
            ident: device.ident,
          },
        },
        result: 'success',
      });

      return reply.send({ deviceId: device.id, vehicleId, deactivated: true });
    }
  );
}
