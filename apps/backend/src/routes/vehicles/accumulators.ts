import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { AuditAction, auditLog, buildAuditActor } from '../../lib/logger/audit.js';
import { requestSchemas } from '../../lib/openapi/request.js';
import { requireOrganizationId } from '../../plugins/tenant.js';
import { AccumulatorService } from '../../services/sensors/AccumulatorService.js';
import { assertVehicle } from '../../services/vehicles/access.js';
import {
  findAccumulatorReadings,
  findVehicleAccumulators,
} from '../../services/vehicles/accumulators.js';
import { accumulatorsResponses, calibrateResponses } from './responses.js';

const params = z.object({
  id: z.string().uuid().describe('Vehicle ID (UUID), as returned by listVehicles.'),
});

const calibrateBody = z.object({
  /** Kilometres for the odometer, hours for engine hours — what a dashboard shows. */
  odometerKm: z
    .number()
    .min(0)
    .max(10_000_000)
    .optional()
    .describe(
      'Odometer reading in km as shown on the dashboard, 0-10,000,000. Omit to leave it unchanged.'
    ),
  engineHours: z
    .number()
    .min(0)
    .max(1_000_000)
    .optional()
    .describe('Engine hours as shown on the dashboard, 0-1,000,000. Omit to leave them unchanged.'),
});

/**
 * A vehicle's running totals, and correcting them.
 *
 * The unit changes at this boundary and nowhere else: everything inside works
 * in metres and seconds, because that is what the telemetry carries and what
 * arithmetic on it should use. An operator types the number on the dashboard.
 */
export default async function vehicleAccumulatorRoutes(fastify: FastifyInstance) {
  fastify.addHook('preHandler', fastify.requireTenant);

  fastify.get(
    '/v1/vehicles/:id/accumulators',
    {
      schema: {
        ...requestSchemas({ params }),
        operationId: 'getVehicleAccumulators',
        summary: 'Get odometer and engine hours',
        description:
          "Returns the vehicle's running odometer in km and engine hours in hours, which source the odometer follows (device or gps) and when it was last updated. Users restricted to specific vehicles get 404 for vehicles outside their grant.",
        tags: ['vehicles'],
        response: accumulatorsResponses.response,
      },
      config: { responseSchemas: accumulatorsResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = params.parse(request.params);
      await assertVehicle(fastify, request, organizationId, id);

      const rows = await findVehicleAccumulators(fastify, id);

      const reading = (kind: 'ODOMETER' | 'ENGINE_HOURS') => {
        const row = rows.find((r) => r.kind === kind);
        return row ? row.raw + row.offset : 0;
      };

      return reply.send({
        odometerKm: reading('ODOMETER') / 1000,
        engineHours: reading('ENGINE_HOURS') / 3600,
        // Which one the odometer is actually following. A fleet wondering why a
        // figure looks low is usually looking at a device that never reported
        // one, where this is integrated from positions and reads a little short.
        odometerSource:
          rows.find((r) => r.kind === 'ODOMETER')?.deviceRaw === null ? 'gps' : 'device',
        updatedAt: rows[0]?.updatedAt ?? null,
      });
    }
  );

  /**
   * Sets a reading to what the dashboard says.
   *
   * A manager's call rather than an admin's: it is a correction to one
   * vehicle's paperwork, the same authority as editing the vehicle itself.
   */
  fastify.put(
    '/v1/vehicles/:id/accumulators',
    {
      preHandler: [fastify.requireManager],
      schema: {
        ...requestSchemas({ params, body: calibrateBody }),
        operationId: 'calibrateVehicleAccumulators',
        summary: 'Calibrate odometer or engine hours',
        description:
          'Sets the odometer (km) and/or engine hours to the value shown on the vehicle dashboard; counting continues from there. Send only the readings to correct. Returns the new values. Requires MANAGER role or above.',
        tags: ['vehicles'],
        response: calibrateResponses.response,
      },
      config: { responseSchemas: calibrateResponses.check },
    },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const organizationId = requireOrganizationId(request);
      const { id } = params.parse(request.params);
      const body = calibrateBody.parse(request.body);
      await assertVehicle(fastify, request, organizationId, id);

      // What it read before, in the same units, so the audit row can say what
      // a correction moved and not only where it landed.
      const previous = await findAccumulatorReadings(fastify, id);
      const was = (kind: 'ODOMETER' | 'ENGINE_HOURS', unit: number) => {
        const row = previous.find((r) => r.kind === kind);
        return row ? (row.raw + row.offset) / unit : null;
      };

      const service = new AccumulatorService(fastify);
      const result: Record<string, number> = {};
      const before: Record<string, number | null> = {};

      if (body.odometerKm !== undefined) {
        before.odometerKm = was('ODOMETER', 1000);
        result.odometerKm =
          (await service.setReading(id, 'ODOMETER', body.odometerKm * 1000)) / 1000;
      }
      if (body.engineHours !== undefined) {
        before.engineHours = was('ENGINE_HOURS', 3600);
        result.engineHours =
          (await service.setReading(id, 'ENGINE_HOURS', body.engineHours * 3600)) / 3600;
      }

      // A hand correction moves every kilometre-based plan on the vehicle, so
      // it is audited like any other write that shifts money or metal.
      auditLog(fastify, {
        action: AuditAction.VEHICLE_CALIBRATED,
        actor: { ...buildAuditActor(request), organizationId },
        target: { type: 'vehicle', id },
        changes: { before, after: result },
        result: 'success',
      });

      return reply.send(result);
    }
  );
}
