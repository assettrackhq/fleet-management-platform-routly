import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { completePlan } from '../../services/maintenance/index.js';
import { notFound } from '../../utils/httpErrors.js';
import { HOUR, KM } from './plans.helpers.js';
import { presentRecord } from './present.js';
import { planCompleteResponses } from './responses.js';
import { planIdParam } from './schemas.js';
import { completeBody } from './schemas.records.js';

export default async function maintenanceCompleteRoutes(fastify: FastifyInstance) {
  /**
   * The work is done: log it and start the next interval.
   *
   * A manager rather than an admin, and deliberately not a plain record POST —
   * completing is the thing that moves the plan, and splitting it into two
   * calls is how a fleet ends up with a service logged and a truck still
   * flashing overdue.
   */
  fastify.post(
    '/v1/maintenance/plans/:id/complete',
    {
      preHandler: fastify.requireManager,
      schema: {
        ...requestSchemas({ params: planIdParam, body: completeBody }),
        operationId: 'completeMaintenancePlan',
        summary: 'Log a completed service',
        description:
          "Records that a plan's service was done and restarts its interval from the given time and readings (default: now and the vehicle's current odometer and engine hours). Creates a maintenance record linked to the plan. Audited. Requires MANAGER role or above. Returns the record with status 201.",
        tags: ['maintenance'],
        response: planCompleteResponses.response,
      },
      config: { responseSchemas: planCompleteResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = planIdParam.parse(request.params);
      const body = completeBody.parse(request.body);

      const result = await completePlan(fastify, organizationId, {
        planId: id,
        performedAt: body.performedAt,
        odometerMeters:
          body.odometerKm === null || body.odometerKm === undefined ? null : body.odometerKm * KM,
        engineSeconds:
          body.engineHours === null || body.engineHours === undefined
            ? null
            : body.engineHours * HOUR,
        cost: body.cost ?? null,
        currency: body.currency,
        vendor: body.vendor,
        notes: body.notes,
        createdById: request.userId ?? null,
      });
      if (!result) notFound('Service plan not found');

      auditLog(fastify, {
        action: AuditAction.MAINTENANCE_PLAN_COMPLETED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'maintenance-record', id: result.record.id, name: result.record.name },
        result: 'success',
      });

      return reply.status(201).send(presentRecord(result.record));
    }
  );
}
