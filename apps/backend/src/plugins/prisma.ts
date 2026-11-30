import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { redactString } from '../lib/logger/redact.js';
import { createPrismaClient } from '../lib/prismaClient.js';

interface PrismaPluginOptions {
  logQueries?: boolean;
}

/**
 * Prisma plugin for Fastify
 *
 * Provides PrismaClient for PostgreSQL database access.
 * Handles connection lifecycle.
 */
async function prismaPlugin(fastify: FastifyInstance, options: PrismaPluginOptions) {
  const { logQueries = false } = options;

  // Create Prisma client
  const prisma = createPrismaClient({
    log: logQueries
      ? [
          { emit: 'event', level: 'query' },
          { emit: 'stdout', level: 'error' },
          { emit: 'stdout', level: 'warn' },
        ]
      : ['error', 'warn'],
  });

  // Log queries in development
  if (logQueries) {
    prisma.$on('query' as never, (e: { query: string; params: string; duration: number }) => {
      const query = e.query.length > 500 ? `${e.query.slice(0, 500)}...` : e.query;
      const params = redactString(e.params || '');
      fastify.log.debug({ query, params, duration: e.duration }, 'Prisma query');
    });
  }

  // Test connection
  try {
    await prisma.$connect();
    fastify.log.info('Prisma connected to PostgreSQL');
  } catch (error) {
    fastify.log.error({ err: error }, 'Failed to connect to PostgreSQL');
    throw error;
  }

  // Decorate fastify
  fastify.decorate('prisma', prisma);

  // Close connection on app close
  fastify.addHook('onClose', async () => {
    await prisma.$disconnect();
    fastify.log.info('Prisma disconnected');
  });
}

export default fp(prismaPlugin, {
  name: 'prisma',
  fastify: '5.x',
});

// Type augmentation for Fastify
declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
  }
}
