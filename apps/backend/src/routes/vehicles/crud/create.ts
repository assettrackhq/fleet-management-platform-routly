import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { isGrantRestrictedUser } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import {
  assertDriverAndGroupInOrganization,
  createVehicle,
  grantVehicleToUser,
} from '../../../services/vehicles/store.js';
import { invalidateFleetListCache } from '../cache.js';
import { vehicleCreateResponses } from '../responses.js';
import { buildAuditActor } from './audit.js';
import { propertyData } from './propertyData.js';
import { createVehicleSchema } from './schemas.js';

export function registerCreateVehicleRoute(fastify: FastifyInstance) {
  fastify.post(
    '/v1/vehicles',
    {
      schema: {
        ...requestSchemas({ body: createVehicleSchema }),
        operationId: 'createVehicle',
        summary: 'Create a vehicle',
        description:
          "Creates a vehicle in the caller's organization and returns it with driver and group. Requires MANAGER role or above. Fails with 400 if driverId or groupId does not exist in the organization. Audit-logged. A user restricted to specific vehicles is automatically granted access to the one they create.",
        tags: ['vehicles'],
        response: vehicleCreateResponses.response,
      },
      config: { responseSchemas: vehicleCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const data = createVehicleSchema.parse(request.body);

      await assertDriverAndGroupInOrganization(fastify, organizationId, data);

      const vehicle = await createVehicle(
        fastify,
        organizationId,
        {
          name: data.name,
          plateNumber: data.plateNumber,
          Organization: { connect: { id: organizationId } },
          brand: data.brand ?? undefined,
          model: data.model ?? undefined,
          year: data.year ?? undefined,
          color: data.color ?? undefined,
          vin: data.vin ?? undefined,
          fuelTankVolume: data.fuelTankVolume ?? undefined,
          initialMileage: data.initialMileage ?? undefined,
          speedLimit: data.speedLimit ?? undefined,
          assetClass: data.assetClass ?? undefined,
          insuranceExpiry: data.insuranceExpiry ?? undefined,
          inspectionExpiry: data.inspectionExpiry ?? undefined,
          ...propertyData(data),
          group: data.groupId ? { connect: { id: data.groupId } } : undefined,
        },
        data.customFields ?? {},
        data.driverId
      );

      await fastify.cache.delete('device-index:v2');
      await invalidateFleetListCache(fastify);

      // RBAC: if a grant-restricted USER creates a vehicle, auto-grant it to
      // them so they don't immediately lose visibility of what they created.
      // Skipped for admins / managers / no-grant USERs (they aren't restricted).
      if (organizationId && request.userId && (await isGrantRestrictedUser(fastify, request))) {
        await grantVehicleToUser(fastify, {
          userId: request.userId,
          vehicleId: vehicle.id,
          organizationId,
        });
      }

      auditLog(fastify, {
        action: AuditAction.VEHICLE_CREATED,
        actor: buildAuditActor(request),
        target: { type: 'vehicle', id: vehicle.id, name: vehicle.name },
        result: 'success',
      });

      return reply.code(201).send({ ...vehicle, isActive: vehicle.archivedAt === null });
    }
  );
}
