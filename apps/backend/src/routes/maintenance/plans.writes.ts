import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { assertVehicle } from '../../services/maintenance/access.js';
import { readingsFor } from '../../services/maintenance/index.js';
import {
  creationOrigins,
  originsForNewAxes,
  placeOrigins,
} from '../../services/maintenance/planOrigins.js';
import {
  createPlan,
  deletePlan,
  findPlan,
  updatePlanBehindLock,
} from '../../services/maintenance/planStore.js';
import { conflict, notFound } from '../../utils/httpErrors.js';
import { changedFields, reload, toStorage } from './plans.helpers.js';
import { planCreateResponses, planUpdateResponses } from './responses.js';
import { planBody, planIdParam, planUpdateBody } from './schemas.js';

/** The write half: creating, editing and deleting plans is a manager's call. */
export async function planWriteRoutes(fastify: FastifyInstance) {
  fastify.post(
    '/v1/maintenance/plans',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ body: planBody }),
        operationId: 'createMaintenancePlan',
        summary: 'Create a maintenance plan',
        description:
          "Creates a recurring service plan for a vehicle, triggered by distance, engine hours and/or elapsed days, whichever comes first. Intervals count from the given last service, or from now and the vehicle's current readings. Audited. Requires MANAGER role or above. Returns the plan with its standing, status 201.",
        tags: ['maintenance'],
        response: planCreateResponses.response,
      },
      config: { responseSchemas: planCreateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const body = planBody.parse(request.body);
      await assertVehicle(fastify, request, organizationId, body.vehicleId);

      // The snapshot is the vehicle's current reading (plans.origin.ts).
      const current = (await readingsFor(fastify, [body.vehicleId])).get(body.vehicleId);
      const stored = toStorage(body);
      const plan = await createPlan(fastify, {
        ...stored,
        ...creationOrigins(stored, current),
        organizationId,
        vehicleId: body.vehicleId,
        name: body.name,
      });

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_PLAN_CREATED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-plan', id: plan.id, name: plan.name },
        result: 'success',
      });

      return reply.status(201).send(await reload(fastify, organizationId, plan.id, plan.vehicleId));
    }
  );

  fastify.patch(
    '/v1/maintenance/plans/:id',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ params: planIdParam, body: planUpdateBody }),
        operationId: 'updateMaintenancePlan',
        summary: 'Update a maintenance plan',
        description:
          'Partially updates a service plan (name, intervals, lead values, last service, enabled flag); the vehicle cannot be changed. Once the plan has service records its last service follows them, and changing lastServiceAt/Km/Hours answers 409. Audited. Requires MANAGER role or above. Returns the plan with its recalculated standing.',
        tags: ['maintenance'],
        response: planUpdateResponses.response,
      },
      config: { responseSchemas: planUpdateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = planIdParam.parse(request.params);
      const body = planUpdateBody.parse(request.body);

      const existing = await findPlan(fastify, organizationId, id);
      if (!existing) notFound('Service plan not found');

      // The origin belongs to the journal once records exist: editing it
      // by hand would fork the plan from its own history.
      const touchesOrigin =
        body.lastServiceAt !== undefined ||
        body.lastServiceKm !== undefined ||
        body.lastServiceHours !== undefined;

      // Readings are fetched before the transaction; the journal is counted
      // inside it, behind the plan's row lock, so a record logged in between
      // cannot slip past the 409 or under a hand-written origin.
      const stored = toStorage(body);
      const proposed = { ...stored, ...(await originsForNewAxes(fastify, existing, stored)) };
      const { updated, data } = await updatePlanBehindLock(fastify, id, (hasJournal) => {
        if (touchesOrigin && hasJournal) {
          conflict('This plan has service records; its origin follows the journal now');
        }
        return placeOrigins(proposed, hasJournal);
      });

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_PLAN_UPDATED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-plan', id, name: existing.name },
        changes: changedFields(existing, updated, [
          ...(Object.keys(data) as Array<keyof typeof data>),
          'lastServiceAt',
          'lastServiceMeters',
          'lastServiceSeconds',
        ]),
        result: 'success',
      });

      return reply.send(await reload(fastify, organizationId, id, existing.vehicleId));
    }
  );

  fastify.delete(
    '/v1/maintenance/plans/:id',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ params: planIdParam }),
        operationId: 'deleteMaintenancePlan',
        summary: 'Delete a maintenance plan',
        description:
          'Permanently deletes a service plan. Service records it produced are kept and unlinked. Audited. Requires MANAGER role or above. Returns 204 with no content.',
        tags: ['maintenance'],
        response: { 204: { description: 'Service plan deleted' } },
      },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = planIdParam.parse(request.params);

      const existing = await findPlan(fastify, organizationId, id);
      if (!existing) notFound('Service plan not found');

      // The records it produced survive it — `planId` is SET NULL. The work
      // happened whether or not anybody still schedules it.
      await deletePlan(fastify, id);

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_PLAN_DELETED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-plan', id, name: existing.name },
        result: 'success',
      });
      return reply.status(204).send();
    }
  );
}
