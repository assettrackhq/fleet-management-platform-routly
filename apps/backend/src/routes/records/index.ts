import type { FastifyInstance } from 'fastify';
import noteRoutes from './notes.js';
import timelineRoutes from './timeline.js';

/**
 * Record notes and timelines.
 *
 * One plugin for the two record-scoped readers/writers, so the tenant guard
 * and the target vocabulary stay in one place rather than one per record
 * type. Reading is for anyone in the organisation; note edits carry their
 * own author-or-admin check inside the handlers.
 */
export default async function recordRoutes(fastify: FastifyInstance) {
  await fastify.register(noteRoutes);
  await fastify.register(timelineRoutes);
}
