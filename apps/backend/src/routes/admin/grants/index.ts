import type { FastifyInstance } from 'fastify';
import { grantReadRoutes } from './reads.js';
import { grantWriteRoutes } from './writes.js';

/**
 * Granular RBAC grant administration routes.
 * All routes require MANAGER (or higher) and are strictly org-scoped.
 */
export default async function grantRoutes(fastify: FastifyInstance) {
  await grantReadRoutes(fastify);
  await grantWriteRoutes(fastify);
}
