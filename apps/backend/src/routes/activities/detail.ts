import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { canAccessVehicle } from '../../lib/rbac/index.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { findActivityDetail } from '../../services/activities/store.js';
import { notFound } from '../../utils/httpErrors.js';
import { activityDetailResponses, idParam } from './schemas.js';

/**
 * One activity, for its own page: an idle, a speeding stretch or a geofence
 * visit opened on its own replays the vehicle's track over its interval.
 */
export default async function activityDetailRoutes(fastify: FastifyInstance) {
  fastify.get(
    '/v1/activities/:id',
    {
      schema: {
        ...requestSchemas({ params: idParam }),
        operationId: 'getActivity',
        summary: 'Get an activity',
        description:
          'Returns one activity with its driver and vehicle, in the shape listActivities uses. Responds 404 if the activity is in another organization or on a vehicle the caller cannot access.',
        tags: ['activities'],
        params: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
        response: activityDetailResponses.response,
      },
      config: { responseSchemas: activityDetailResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = idParam.parse(request.params);

      const activity = await findActivityDetail(fastify.prisma, id, organizationId);
      if (!activity) notFound('Activity not found');
      if (!(await canAccessVehicle(fastify, request, activity.vehicleId))) {
        notFound('Activity not found');
      }

      return reply.send(activity);
    }
  );
}
