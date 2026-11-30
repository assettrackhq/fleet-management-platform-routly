import type { FastifyInstance } from 'fastify';
import connectedAppRoutes from './connectedApps.js';
import wellKnownRoutes from './wellKnown.js';

/** OAuth for AI agents: discovery documents and the person's connected apps. */
export default async function oauthRoutes(fastify: FastifyInstance) {
  await fastify.register(wellKnownRoutes);
  await fastify.register(connectedAppRoutes);
}
