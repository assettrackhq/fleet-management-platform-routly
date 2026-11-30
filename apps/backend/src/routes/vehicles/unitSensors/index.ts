import type { FastifyInstance } from 'fastify';
import sensorReadRoutes from './read.js';
import sensorResetRoutes from './reset.js';
import sensorTemplateRoutes from './template.js';
import sensorWriteRoutes from './write.js';

/** A unit's sensor list (#110): read by anyone with the vehicle, written by a manager. */
export default async function unitSensorRoutes(fastify: FastifyInstance) {
  await fastify.register(sensorReadRoutes);
  await fastify.register(sensorWriteRoutes);
  await fastify.register(sensorTemplateRoutes);
  await fastify.register(sensorResetRoutes);
}
