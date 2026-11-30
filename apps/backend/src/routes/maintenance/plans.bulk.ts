import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { creationOrigins } from '../../services/maintenance/planOrigins.js';
import { createPlan, vehicleIdsOfGroup } from '../../services/maintenance/planStore.js';
import { badRequest } from '../../utils/httpErrors.js';
import {
  auditPlanCreated,
  type BulkOutcome,
  presentCreated,
  resolveBulkTargets,
} from './bulkTargets.js';
import { toStorage } from './plans.helpers.js';
import { bulkPlanResponses } from './responses.js';
import { BULK_PLAN_MAX_VEHICLES, bulkPlanBody } from './schemas.js';

/**
 * One plan shape for many vehicles: the same oil change across the fleet
 * without opening the modal forty times. Partial success is the normal outcome
 * — a trailer cannot take engine hours, a vehicle outside the caller's grants
 * is not theirs to schedule — so each vehicle answers for itself instead of
 * failing the batch.
 */
export default async function maintenanceBulkPlanRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/v1/maintenance/plans/bulk',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ body: bulkPlanBody }),
        operationId: 'bulkCreateMaintenancePlans',
        summary: 'Create a maintenance plan for many vehicles',
        description:
          `Creates the same service plan for each listed vehicle and every vehicle of the given group, at most ${BULK_PLAN_MAX_VEHICLES} in all (400 beyond). ` +
          "Each vehicle succeeds or fails on its own: one that is missing, outside the caller's access, or a trailer given an engine-hours interval is reported in `failed` with a reason, and the rest are created. " +
          "Each plan starts from the vehicle's current readings unless a last service is given. Audited per plan. Requires MANAGER role or above. Returns the created plans and the failures, status 201.",
        tags: ['maintenance'],
        response: bulkPlanResponses.response,
      },
      config: { responseSchemas: bulkPlanResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { vehicleIds: listed, groupId, ...shape } = bulkPlanBody.parse(request.body);

      // A vehicle named twice, or named and in the group, is one vehicle: two
      // identical plans on it would warn twice about the same oil change.
      const ids = new Set(listed ?? []);
      if (groupId) {
        for (const id of await vehicleIdsOfGroup(fastify, organizationId, groupId)) ids.add(id);
      }
      // Refused rather than cut: dropping the vehicles past the ceiling would
      // answer 201 for a fleet that is only partly scheduled, and say nothing
      // about which part.
      if (ids.size > BULK_PLAN_MAX_VEHICLES) {
        badRequest(`At most ${BULK_PLAN_MAX_VEHICLES} vehicles per bulk plan; got ${ids.size}`);
      }
      const vehicleIds = [...ids];

      const { readings, reject } = await resolveBulkTargets(
        fastify,
        request,
        organizationId,
        vehicleIds
      );

      const created: string[] = [];
      const failed: BulkOutcome[] = [];
      const stored = toStorage(shape);

      for (const vehicleId of vehicleIds) {
        const rejection = reject(vehicleId, { usesEngineHours: stored.intervalSeconds != null });
        if (rejection) {
          failed.push({ vehicleId, reason: rejection.reason });
          continue;
        }
        const plan = await createPlan(fastify, {
          ...stored,
          ...creationOrigins(stored, readings.get(vehicleId)),
          organizationId,
          vehicleId,
          name: shape.name,
        });
        created.push(plan.id);

        auditPlanCreated(fastify, request, organizationId, plan);
      }

      return reply.status(201).send({
        created: await presentCreated(fastify, organizationId, created),
        failed,
      });
    }
  );
}
