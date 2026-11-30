import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog } from '../../../lib/logger/audit.js';
import { requestSchemas } from '../../../lib/openapi/request.js';
import { canAccessVehicle } from '../../../lib/rbac/index.js';
import { requireOrganizationId } from '../../../plugins/tenant.js';
import {
  assertDriverAndGroupInOrganization,
  findVehicle,
  updateVehicle,
} from '../../../services/vehicles/store.js';
import { notFound } from '../../../utils/httpErrors.js';
import { invalidateFleetListCache } from '../cache.js';
import { vehicleUpdateResponses } from '../responses.js';
import { vehicleIdParam } from '../schemas.js';
import { buildAuditActor, buildVehicleChanges } from './audit.js';
import { propertyData } from './propertyData.js';
import { updateVehicleSchema } from './schemas.js';

export function registerUpdateVehicleRoute(fastify: FastifyInstance) {
  fastify.patch(
    '/v1/vehicles/:id',
    {
      schema: {
        ...requestSchemas({ body: updateVehicleSchema }),
        operationId: 'updateVehicle',
        summary: 'Update a vehicle',
        description:
          'Partially updates a vehicle: only the fields sent are changed. Returns the updated vehicle. Requires MANAGER role or above. Fails with 400 if driverId or groupId does not exist in the organization. The tracker password is a device secret: set it through updateDevice. Audit-logged.',
        tags: ['vehicles'],
        params: {
          type: 'object',
          properties: {
            id: { type: 'string', description: 'Vehicle ID (UUID), as returned by listVehicles.' },
          },
          required: ['id'],
        },
        response: vehicleUpdateResponses.response,
      },
      config: { responseSchemas: vehicleUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = vehicleIdParam.parse(request.params);
      const data = updateVehicleSchema.parse(request.body);

      const existing = await findVehicle(fastify, id);
      if (!existing || (organizationId && existing.organizationId !== organizationId)) {
        notFound('Vehicle not found');
      }

      // RBAC: grant-restricted USERs may only mutate their accessible vehicles.
      if (!(await canAccessVehicle(fastify, request, id))) {
        notFound('Vehicle not found');
      }

      await assertDriverAndGroupInOrganization(fastify, organizationId, data);

      const updateData: Prisma.VehicleUpdateInput = propertyData(data);
      if (data.name !== undefined) updateData.name = data.name;
      if (data.plateNumber !== undefined) updateData.plateNumber = data.plateNumber;
      if (data.brand !== undefined) updateData.brand = data.brand;
      if (data.model !== undefined) updateData.model = data.model;
      if (data.year !== undefined) updateData.year = data.year;
      if (data.color !== undefined) updateData.color = data.color;
      if (data.vin !== undefined) updateData.vin = data.vin;
      if (data.fuelTankVolume !== undefined) updateData.fuelTankVolume = data.fuelTankVolume;
      if (data.initialMileage !== undefined) updateData.initialMileage = data.initialMileage;
      if (data.speedLimit !== undefined && data.speedLimit !== null)
        updateData.speedLimit = data.speedLimit;
      if (data.assetClass !== undefined) updateData.assetClass = data.assetClass;
      if (data.insuranceExpiry !== undefined) updateData.insuranceExpiry = data.insuranceExpiry;
      if (data.inspectionExpiry !== undefined) updateData.inspectionExpiry = data.inspectionExpiry;
      if (data.groupId !== undefined) {
        updateData.group = data.groupId ? { connect: { id: data.groupId } } : { disconnect: true };
      }

      const vehicle = await updateVehicle(
        fastify,
        organizationId,
        id,
        updateData,
        data.customFields,
        data.driverId
      );

      await fastify.cache.delete('device-index:v2');
      await invalidateFleetListCache(fastify);

      auditLog(fastify, {
        action: AuditAction.VEHICLE_UPDATED,
        actor: buildAuditActor(request),
        target: { type: 'vehicle', id: vehicle.id, name: vehicle.name },
        changes: buildVehicleChanges(
          existing as Record<string, unknown>,
          data as Record<string, unknown>,
          vehicle as unknown as Record<string, unknown>
        ),
        result: 'success',
      });

      return reply.send({ ...vehicle, isActive: vehicle.archivedAt === null });
    }
  );
}
