import type { FastifyInstance } from 'fastify';
import { registerCreateVehicleRoute } from './create.js';
import { registerDeleteVehicleRoute } from './remove.js';
import { registerUpdateVehicleRoute } from './update.js';

export default async function crudRoutes(fastify: FastifyInstance) {
  registerCreateVehicleRoute(fastify);
  registerUpdateVehicleRoute(fastify);
  registerDeleteVehicleRoute(fastify);
}
