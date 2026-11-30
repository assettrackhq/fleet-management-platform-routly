import type { FastifyInstance } from 'fastify';
import { registerClaimRoute } from './claim.js';
import { registerHealthRoute } from './health.js';

export default async function adminFleetHealthRoutes(fastify: FastifyInstance) {
  registerHealthRoute(fastify);
  registerClaimRoute(fastify);
}
