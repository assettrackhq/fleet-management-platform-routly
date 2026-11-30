import type { FastifyInstance } from 'fastify';
import { FuelRecalculation, MAX_RECALC_DAYS } from '../../services/fuel/recalculation.js';
import { registerRecalculationRoutes } from '../recalculation.js';

/**
 * Recalculating fills and drains for a period after a unit's fuel module
 * changed (#114). The POST claims the organisation's slot and returns 202; the
 * work runs in the background, chunked, and the GET reports how it went.
 */
export function registerFuelRecalculationRoutes(fastify: FastifyInstance) {
  registerRecalculationRoutes(fastify, {
    path: '/v1/fuel/recalculations',
    tag: 'fuel',
    job: (instance) => new FuelRecalculation(instance),
    vehicleDescription: 'Unit whose fill and drain events are recalculated.',
    conflictMessage:
      'A fuel recalculation is already running for this organization; try again when it finishes',
    unpoweredMessage:
      'An unpowered unit has no fuel module, so there are no fills or drains to recalculate',
    start: {
      operationId: 'startFuelRecalculation',
      summary: 'Recalculate fuel fills and drains for a period',
      description: `Runs fill and drain detection again over one unit's stored telemetry for a period of at most ${MAX_RECALC_DAYS} days, on the unit's current fuel module, and replaces the FUEL_FILL and FUEL_DRAIN events in that period with the result; unchanged events keep their IDs and nothing is notified. Fill and drain detection is replayed over the fuel level as it was stored, so a change to which level sensors are summed applies to new telemetry only. An unpowered unit is refused with 400: it has no fuel module. Runs in the background: answers 202 with the job status at once, 409 while another recalculation runs for the organization. Poll getFuelRecalculation for progress. Requires ADMIN role.`,
    },
    current: {
      operationId: 'getFuelRecalculation',
      summary: 'Get the latest fuel recalculation',
      description:
        "Returns the organization's latest fuel recalculation (running, done or failed, kept for 24 hours), or status null when there is none.",
    },
  });
}
