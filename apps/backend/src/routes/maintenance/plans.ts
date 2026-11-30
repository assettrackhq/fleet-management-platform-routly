import type { FastifyInstance } from 'fastify';
import { planReadRoutes } from './plans.reads.js';
import { planWriteRoutes } from './plans.writes.js';

/**
 * Service plans: what a vehicle needs again, and when it next needs it.
 *
 * Reading is open to anyone in the fleet — a driver should be able to see that
 * the van they are taking out is overdue. Writing is a manager's call, the same
 * authority as editing the vehicle itself.
 */
export default async function maintenancePlanRoutes(fastify: FastifyInstance) {
  await planReadRoutes(fastify);
  await planWriteRoutes(fastify);
}
