import type { FastifyInstance } from 'fastify';
import deviceReadRoutes from './devices.read.js';
import deviceWriteRoutes from './devices.write.js';
import deviceTypeRoutes from './deviceTypes.js';

/**
 * Devices and their type catalogue (#109). The catalogue is global; the
 * device registry belongs to an organization.
 */
export default async function deviceRoutes(fastify: FastifyInstance) {
  await fastify.register(deviceTypeRoutes);
  await fastify.register(async (scoped) => {
    scoped.addHook('preHandler', scoped.requireTenant);
    await scoped.register(deviceReadRoutes);
    await scoped.register(deviceWriteRoutes);
  });
}
