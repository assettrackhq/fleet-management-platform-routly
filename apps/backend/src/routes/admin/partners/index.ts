import type { FastifyInstance } from 'fastify';
import { registerPartnerAllocationRoutes } from './allocation.js';
import { registerPartnerCredentialRoutes } from './credentials.js';
import { registerPartnerInventoryRoutes } from './inventory.js';
import { registerPartnerManageRoutes } from './manage.js';
import { registerPartnerTreeRoutes } from './tree.js';

/**
 * The distribution chain: partners, their provider tokens, the device pool and
 * who each device has been allocated to. Every route is SUPER_ADMIN only — this
 * is the console's own surface, not a tenant API.
 */
export default async function adminPartnersRoutes(fastify: FastifyInstance) {
  registerPartnerTreeRoutes(fastify);
  registerPartnerManageRoutes(fastify);
  registerPartnerCredentialRoutes(fastify);
  registerPartnerInventoryRoutes(fastify);
  registerPartnerAllocationRoutes(fastify);
}
