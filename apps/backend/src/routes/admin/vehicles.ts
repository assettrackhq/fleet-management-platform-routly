import { VehicleResponseSchema } from '@routly/shared';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { responseSchemas } from '../../lib/openapi/response.js';
import {
  findOrganizationById,
  findOrganizationHeader,
} from '../../services/organizations/store.js';
import {
  assertRelationsBelong,
  createOrganizationVehicle,
  findVehicleForAdmin,
  listOrganizationVehicles,
  presentAdminVehicle,
  updateVehicleForAdmin,
} from '../../services/vehicles/admin.js';
import { badRequest, notFound } from '../../utils/httpErrors.js';
import { createVehicleSchema, updateVehicleSchema } from '../vehicles/schemas.js';

/**
 * Units, as the console sees them: across organisations.
 *
 * `/v1/vehicles` is scoped to the caller's own organisation by `tenant.ts`,
 * which is right for the product and useless for onboarding — a SUPER_ADMIN
 * setting a customer up belongs to no organisation of theirs. These routes take
 * the organisation as a parameter instead, and reuse the product's own
 * validation so the two cannot drift.
 */

const orgParam = z.object({ id: z.string().min(1).describe('Organization id.') });
const vehicleParam = z.object({ id: z.string().min(1).describe('Vehicle id.') });

// The organisation header plus the pickers the onboarding console needs next
// to the rows. Vehicles reuse the shared wire shape, as the product routes do.
const adminOrgVehiclesResponses = responseSchemas({
  200: z.looseObject({
    organization: z.looseObject({
      id: z.string(),
      name: z.string(),
      slug: z.string(),
      isActive: z.boolean(),
      partnerId: z.string().nullable(),
    }),
    data: z.array(VehicleResponseSchema),
    groups: z.array(z.looseObject({ id: z.string(), name: z.string() })),
    drivers: z.array(z.looseObject({ id: z.string(), name: z.string() })),
  }),
});

const adminVehicleCreateResponses = responseSchemas({ 201: VehicleResponseSchema });
const adminVehicleUpdateResponses = responseSchemas({ 200: VehicleResponseSchema });

export default async function adminVehiclesRoutes(fastify: FastifyInstance) {
  const { requireSuperAdmin } = fastify;

  fastify.get(
    '/v1/admin/organizations/:id/vehicles',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: orgParam }),
        operationId: 'listAdminOrganizationVehicles',
        summary: 'List vehicles of an organization',
        description:
          'Returns the organization header, all its vehicles, and its groups and drivers for pickers. Requires SUPER_ADMIN role.',
        tags: ['admin', 'vehicles'],
        response: adminOrgVehiclesResponses.response,
      },
      config: { responseSchemas: adminOrgVehiclesResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = orgParam.parse(request.params);

      const organization = await findOrganizationHeader(fastify, id);
      if (!organization) notFound('Organization not found');

      const [vehicles, groups, drivers] = await listOrganizationVehicles(fastify, id);

      return reply.send({ organization, data: vehicles.map(presentAdminVehicle), groups, drivers });
    }
  );

  fastify.post(
    '/v1/admin/organizations/:id/vehicles',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: orgParam, body: createVehicleSchema }),
        operationId: 'createAdminOrganizationVehicle',
        summary: 'Create a vehicle in an organization',
        description:
          'Creates a vehicle in the given organization; ident and provider device id must be globally unique, group and driver must belong to it. Audited. Requires SUPER_ADMIN role.',
        tags: ['admin', 'vehicles'],
        response: adminVehicleCreateResponses.response,
      },
      config: { responseSchemas: adminVehicleCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = orgParam.parse(request.params);
      const data = createVehicleSchema.parse(request.body);

      const organization = await findOrganizationById(fastify, id);
      if (!organization) badRequest('Organization not found');

      await assertRelationsBelong(fastify, id, data);

      const vehicle = await createOrganizationVehicle(
        fastify,
        {
          ...(({ isActive, ...fields }) => fields)(data),
          ...(data.isActive !== undefined ? { archivedAt: data.isActive ? null : new Date() } : {}),
          groupId: data.groupId ?? undefined,
          // Non-null in the schema with a default, so clearing it means
          // "leave the default alone" rather than "store nothing".
          speedLimit: data.speedLimit ?? undefined,
          organizationId: id,
        },
        data.driverId
      );

      await fastify.cache.delete('device-index:v2');

      auditLog(fastify, {
        action: AuditAction.VEHICLE_CREATED,
        actor: { ...buildAuditActor(request), organizationId: id },
        target: { type: 'vehicle', id: vehicle.id, name: vehicle.name },
        result: 'success',
      });

      return reply.code(201).send(presentAdminVehicle(vehicle));
    }
  );

  fastify.patch(
    '/v1/admin/vehicles/:id',
    {
      preHandler: [requireSuperAdmin],
      schema: {
        ...requestSchemas({ params: vehicleParam, body: updateVehicleSchema }),
        operationId: 'updateAdminVehicle',
        summary: 'Update a vehicle',
        description:
          'Changes fields of any vehicle regardless of organization, with the same identifier uniqueness checks as create. Audited. Requires SUPER_ADMIN role.',
        tags: ['admin', 'vehicles'],
        response: adminVehicleUpdateResponses.response,
      },
      config: { responseSchemas: adminVehicleUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const { id } = vehicleParam.parse(request.params);
      const data = updateVehicleSchema.parse(request.body);

      const before = await findVehicleForAdmin(fastify, id);
      if (!before) notFound('Vehicle not found');

      await assertRelationsBelong(fastify, before.organizationId, data);

      const vehicle = await updateVehicleForAdmin(
        fastify,
        id,
        {
          ...(({ isActive, ...fields }) => fields)(data),
          ...(data.isActive !== undefined ? { archivedAt: data.isActive ? null : new Date() } : {}),
          speedLimit: data.speedLimit ?? undefined,
        },
        data.driverId
      );

      await fastify.cache.delete('device-index:v2');

      auditLog(fastify, {
        action: AuditAction.VEHICLE_UPDATED,
        actor: { ...buildAuditActor(request), organizationId: before.organizationId },
        target: { type: 'vehicle', id, name: vehicle.name },
        changes: { before: { ...before }, after: { ...vehicle } },
        result: 'success',
      });

      return reply.send(presentAdminVehicle(vehicle));
    }
  );
}
