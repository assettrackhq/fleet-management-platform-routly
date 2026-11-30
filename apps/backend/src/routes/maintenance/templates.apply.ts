import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { creationOrigins } from '../../services/maintenance/planOrigins.js';
import {
  createPlan,
  vehicleIdsOfGroup,
  vehiclesFollowingTemplate,
} from '../../services/maintenance/planStore.js';
import { findTemplate } from '../../services/maintenance/templateStore.js';
import { badRequest, notFound } from '../../utils/httpErrors.js';
import {
  ALREADY_PLANNED,
  auditPlanCreated,
  type BulkOutcome,
  presentCreated,
  resolveBulkTargets,
} from './bulkTargets.js';
import { toStorage } from './plans.helpers.js';
import { templateApplyResponses } from './responses.templates.js';
import { BULK_PLAN_MAX_VEHICLES, templateApplyBody, templateIdParam } from './schemas.js';

/**
 * A template stamped onto vehicles: bulk creation with `sourceTemplateId`
 * kept, so a later template edit can follow. Each plan starts from its
 * vehicle's reading with the creation snapshot, the same as a bulk plan.
 */
export default async function maintenanceTemplateApplyRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/v1/maintenance/templates/:id/apply',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ params: templateIdParam, body: templateApplyBody }),
        operationId: 'applyMaintenanceTemplate',
        summary: 'Create plans from a maintenance plan template',
        description:
          `Creates a plan from the template for each listed vehicle and every vehicle of the given group (the template's own group when none is given), at most ${BULK_PLAN_MAX_VEHICLES} in all (400 beyond). ` +
          "Each vehicle succeeds or fails on its own: one that is missing, outside the caller's access, or a trailer given an engine-hours interval is reported in `failed`; one that already has a plan from this template is left alone and reported in `skipped`. " +
          'Plans start from the current readings and remember the template. Audited per plan. Requires MANAGER role or above. Returns the created plans, the failures and the skipped vehicles, status 201.',
        tags: ['maintenance'],
        response: templateApplyResponses.response,
      },
      config: { responseSchemas: templateApplyResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = templateIdParam.parse(request.params);
      const body = templateApplyBody.parse(request.body);

      const template = await findTemplate(fastify, organizationId, id);
      if (!template) notFound('Template not found');

      const ids = new Set(body.vehicleIds ?? []);
      const groupId = body.groupId ?? template.groupId;
      if (groupId) {
        for (const vehicleId of await vehicleIdsOfGroup(fastify, organizationId, groupId)) {
          ids.add(vehicleId);
        }
      }
      // Refused rather than cut, like a bulk plan: a 201 for a fleet only
      // partly scheduled would not say which part.
      if (ids.size > BULK_PLAN_MAX_VEHICLES) {
        badRequest(`At most ${BULK_PLAN_MAX_VEHICLES} vehicles per apply; got ${ids.size}`);
      }
      const vehicleIds = [...ids];

      const { readings, reject } = await resolveBulkTargets(
        fastify,
        request,
        organizationId,
        vehicleIds
      );

      // Applying again is how a template reaches a vehicle added to its group
      // since; the vehicles it already reached keep the plan they have.
      const planned = await vehiclesFollowingTemplate(fastify, template.id, vehicleIds);

      const created: string[] = [];
      const failed: BulkOutcome[] = [];
      const skipped: BulkOutcome[] = [];
      for (const vehicleId of vehicleIds) {
        const rejection = reject(vehicleId, {
          usesEngineHours: template.intervalSeconds !== null,
          alreadyPlanned: planned,
        });
        if (rejection) {
          (rejection.kind === 'skipped' ? skipped : failed).push({
            vehicleId,
            reason: rejection.reason,
          });
          continue;
        }
        // The unique (vehicle, template) index settles an apply that raced
        // this one: its plan stands, this vehicle counts as skipped.
        const plan = await createPlan(fastify, {
          organizationId,
          vehicleId,
          name: template.name,
          notes: template.notes,
          intervalMeters: template.intervalMeters,
          intervalSeconds: template.intervalSeconds,
          intervalDays: template.intervalDays,
          leadMeters: template.leadMeters,
          leadSeconds: template.leadSeconds,
          leadDays: template.leadDays,
          isEnabled: template.isEnabled,
          ...creationOrigins(toStorage({}), readings.get(vehicleId)),
          sourceTemplateId: template.id,
        }).catch((error: unknown) => {
          if ((error as { code?: string }).code === 'P2002') return null;
          throw error;
        });
        if (!plan) {
          skipped.push({ vehicleId, reason: ALREADY_PLANNED });
          continue;
        }
        created.push(plan.id);

        auditPlanCreated(fastify, request, organizationId, plan);
      }

      return reply.status(201).send({
        created: await presentCreated(fastify, organizationId, created),
        failed,
        skipped,
      });
    }
  );
}
