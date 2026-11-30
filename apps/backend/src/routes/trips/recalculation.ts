import type { FastifyInstance } from 'fastify';
import { MAX_RECALC_DAYS } from '../../services/recalculation/RecalculationJob.js';
import { TripRecalculation } from '../../services/trip-detection/recalculation.js';
import { registerRecalculationRoutes } from '../recalculation.js';

/**
 * Recalculating a unit's trips for a period after its trip detection changed
 * (#115), on the same background runner as the fuel recalculation.
 */
export async function tripRecalculationRoutes(fastify: FastifyInstance) {
  registerRecalculationRoutes(fastify, {
    path: '/v1/trips/recalculations',
    tag: 'trips',
    job: (instance) => new TripRecalculation(instance),
    vehicleDescription: 'Unit whose trips are recalculated.',
    conflictMessage:
      'A trip recalculation is already running for this organization; try again when it finishes',
    start: {
      operationId: 'startTripRecalculation',
      summary: 'Recalculate trips for a period',
      description: `Runs trip detection again over one unit's stored telemetry for a period of at most ${MAX_RECALC_DAYS} days, on the unit's current trip detection settings, and replaces the TRIP_START and TRIP_END events and the trips ending in that period with the result. A trip that starts when it did keeps its ID, driver, record notes and expenses, with its distance, duration and speeds rewritten; a trip somebody annotated is never deleted; nothing is notified. Stored telemetry keeps no raw parameters, so a chosen ignition sensor other than the channel and the private-use sensor are not read. Runs in the background: answers 202 with the job status at once, 409 while another trip recalculation runs for the organization. Poll getTripRecalculation for progress. Requires ADMIN role.`,
    },
    current: {
      operationId: 'getTripRecalculation',
      summary: 'Get the latest trip recalculation',
      description:
        "Returns the organization's latest trip recalculation (running, done or failed, kept for 24 hours), or status null when there is none.",
    },
  });
}
