import type { Prisma } from '@prisma/client';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor, diffSentFields } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { resolveVehicleScope, toVehicleIdFilter } from '../../lib/rbac/index.js';
import { isManagerOrAbove, requireOrganizationId } from '../../plugins/tenant.js';
import {
  findActivityInOrganization,
  findDriverInOrganization,
  findVehicleName,
  updateActivity,
} from '../../services/activities/store.js';
import { forbidden, notFound } from '../../utils/httpErrors.js';
import { activityUpdateResponses, enrichBody, idParam } from './schemas.js';

export async function activityUpdateRoutes(fastify: FastifyInstance) {
  fastify.patch(
    '/v1/activities/:id',
    {
      schema: {
        ...requestSchemas({ body: enrichBody }),
        ...requestSchemas({ params: idParam }),
        operationId: 'updateActivity',
        summary: 'Annotate an activity',
        description:
          'Sets the human-entered fields of an activity: category, comment, tags and driver. Derived fields (type, times, metrics) cannot be changed. Changing the driver requires MANAGER or above (403 otherwise). Responds 404 if the activity is inaccessible or the driver is not in the organisation.',
        tags: ['activities'],
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
        response: activityUpdateResponses.response,
      },
      config: { responseSchemas: activityUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = idParam.parse(request.params);
      const data = enrichBody.parse(request.body);

      const existing = await findActivityInOrganization(fastify.prisma, id, organizationId);
      if (!existing) notFound('Activity not found');

      const accessibleIds = toVehicleIdFilter(await resolveVehicleScope(fastify, request));
      if (accessibleIds !== null && !accessibleIds.includes(existing.vehicleId)) {
        notFound('Activity not found');
      }

      if (data.driverId !== undefined && data.driverId !== existing.driverId) {
        if (!isManagerOrAbove(request)) forbidden('Manager access required');
      }
      if (data.driverId) {
        const driver = await findDriverInOrganization(
          fastify.prisma,
          data.driverId,
          organizationId
        );
        if (!driver) notFound('Driver not found');
      }

      const updated = await updateActivity(fastify.prisma, id, data as Prisma.ActivityUpdateInput);

      const changes = diffSentFields(
        existing as unknown as Record<string, unknown>,
        data as unknown as Record<string, unknown>
      );
      if (changes) {
        const vehicle = await findVehicleName(fastify.prisma, existing.vehicleId);
        auditLog(fastify, {
          action: AuditAction.ACTIVITY_UPDATED,
          actor: buildAuditActor(request),
          target: { type: 'activity', id, name: vehicle?.name },
          changes,
          result: 'success',
        });
      }
      return reply.send(updated);
    }
  );
}
