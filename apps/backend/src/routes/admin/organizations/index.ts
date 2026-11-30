import type { FastifyInstance } from 'fastify';
import { organizationReadRoutes } from './reads.js';
import { organizationWriteRoutes } from './writes.js';

export interface OrganizationParams {
  id: string;
}

export interface ListQuerystring {
  page?: string;
  limit?: string;
  search?: string;
  isActive?: string;
}

export default async function adminOrganizationsRoutes(fastify: FastifyInstance) {
  await organizationReadRoutes(fastify);
  await organizationWriteRoutes(fastify);
}
