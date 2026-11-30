import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { requestSchemas } from '../lib/openapi/request.js';
import { isoDateTime, responseSchemas } from '../lib/openapi/response.js';
import { canAccessVehicle } from '../lib/rbac/index.js';
import { requireOrganizationId } from '../plugins/tenant.js';
import { resolveIdentWindows } from '../services/devices/identWindows.js';
import {
  MAX_RECALC_DAYS,
  type RecalculationJob,
} from '../services/recalculation/RecalculationJob.js';
import { findRecalculationVehicle } from '../services/recalculation/vehicleTarget.js';
import { badRequest, conflict, notFound } from '../utils/httpErrors.js';

/**
 * The two routes of a background recalculation (#114, #115): the POST claims
 * the organisation's slot and returns 202, the work runs chunked in the
 * background, and the GET reports how it went.
 */
export interface RecalculationRoutes {
  path: string;
  tag: string;
  job: (fastify: FastifyInstance) => RecalculationJob;
  /** What the vehicle's recalculation replaces, for the request's description. */
  vehicleDescription: string;
  conflictMessage: string;
  /**
   * Set when the module has nothing to recalculate on an unpowered unit — a
   * trailer has no fuel module — and the 400 it answers with.
   */
  unpoweredMessage?: string;
  start: { operationId: string; summary: string; description: string };
  current: { operationId: string; summary: string; description: string };
}

const statusSchema = z.looseObject({
  jobId: z.string(),
  vehicleId: z.string(),
  from: isoDateTime(),
  to: isoDateTime(),
  state: z.enum(['running', 'done', 'failed']),
  chunksDone: z.number(),
  chunksTotal: z.number(),
  eventsAdded: z.number(),
  eventsRemoved: z.number(),
  startedAt: isoDateTime(),
  finishedAt: isoDateTime().optional(),
  error: z.string().optional(),
});

const startResponses = responseSchemas({ 202: statusSchema });
const currentResponses = responseSchemas({
  200: z.looseObject({ status: statusSchema.nullable() }),
});

export function registerRecalculationRoutes(fastify: FastifyInstance, spec: RecalculationRoutes) {
  const startSchema = z.object({
    vehicleId: z.string().min(1).describe(spec.vehicleDescription),
    from: z
      .string()
      .datetime()
      .describe(
        `Period start, ISO 8601 UTC datetime; at most ${MAX_RECALC_DAYS} days ago, the time raw telemetry is kept.`
      ),
    to: z
      .string()
      .datetime()
      .describe(
        `Period end, ISO 8601 UTC datetime; at most ${MAX_RECALC_DAYS} days after from, the time raw telemetry is kept.`
      ),
  });

  async function start(request: FastifyRequest, reply: FastifyReply) {
    const organizationId = requireOrganizationId(request);
    const body = startSchema.parse(request.body);
    const from = new Date(body.from);
    const to = new Date(Math.min(new Date(body.to).getTime(), Date.now()));
    const days = (to.getTime() - from.getTime()) / 86_400_000;
    if (days <= 0) badRequest('The period ends before it begins');
    if (days > MAX_RECALC_DAYS) {
      badRequest(
        `Raw telemetry is kept for ${MAX_RECALC_DAYS} days; a longer period would replace events with nothing`
      );
    }
    if (from.getTime() < Date.now() - MAX_RECALC_DAYS * 86_400_000) {
      badRequest(
        `Raw telemetry is kept for ${MAX_RECALC_DAYS} days; a period that starts earlier would replace events with nothing`
      );
    }

    const vehicle = await findRecalculationVehicle(fastify.prisma, body.vehicleId, organizationId);
    if (!vehicle || !(await canAccessVehicle(fastify, request, vehicle.id))) {
      notFound('Vehicle not found');
    }
    if (spec.unpoweredMessage && vehicle.assetClass === 'UNPOWERED') {
      badRequest(spec.unpoweredMessage);
    }
    if ((await resolveIdentWindows(fastify.prisma, vehicle.id, from, to)).length === 0) {
      badRequest('The unit has no device, so there is no telemetry to recalculate');
    }

    const result = await spec
      .job(fastify)
      .start(organizationId, vehicle.id, from, to, request.userId);
    if (!result.started) conflict(spec.conflictMessage);
    return reply.code(202).send(result.status);
  }

  fastify.post(
    spec.path,
    {
      preHandler: [fastify.requireAdmin],
      schema: {
        ...requestSchemas({ body: startSchema }),
        ...spec.start,
        tags: [spec.tag],
        response: startResponses.response,
      },
      config: { responseSchemas: startResponses.check },
    },
    (request, reply) => start(request, reply)
  );

  fastify.get(
    `${spec.path}/current`,
    {
      schema: {
        ...spec.current,
        tags: [spec.tag],
        response: currentResponses.response,
      },
      config: { responseSchemas: currentResponses.check },
    },
    async (request) => ({
      status: await spec.job(fastify).status(requireOrganizationId(request)),
    })
  );
}
