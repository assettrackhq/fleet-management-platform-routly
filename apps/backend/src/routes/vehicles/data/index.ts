import type { FastifyInstance } from 'fastify';
import { registerMessagesRoute } from './messages.js';
import { registerSeriesRoute } from './series.js';
import { registerStateRoute } from './state.js';

/**
 * What one vehicle reports, beyond the fixed channels the fleet board reads:
 * its live state with every named sensor, the raw message log, and sensor
 * series for charts. The vehicle page's «Data» tab is built on these.
 */
export default async function vehicleDataRoutes(fastify: FastifyInstance) {
  await registerStateRoute(fastify);
  await registerMessagesRoute(fastify);
  await registerSeriesRoute(fastify);
}
