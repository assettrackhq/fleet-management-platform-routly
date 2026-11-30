import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { reconcileCommands } from '../services/deviceCommands/index.js';

/**
 * Settles queued device commands: executed, failed, or expired past their TTL.
 * Half a minute is fine — an operator watching a relay command refreshes by hand.
 */
const TICK_MS = 30_000;

async function commandReconcilerPlugin(fastify: FastifyInstance) {
  const tick = async () => {
    try {
      const result = await reconcileCommands(fastify);
      if (result.executed + result.failed + result.expired > 0) {
        fastify.log.info(result, 'Command reconciler settled commands');
      }
    } catch (error) {
      // A failing tick must never take the process down with it.
      fastify.log.error({ err: error }, 'Command reconciler tick failed');
    }
  };

  const timer = setInterval(tick, TICK_MS);
  timer.unref();

  fastify.addHook('onClose', async () => clearInterval(timer));
  fastify.decorate('runCommandReconcile', tick);
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Exposed so a test or an operator can run it without waiting. */
    runCommandReconcile: () => Promise<void>;
  }
}

export default fp(commandReconcilerPlugin, {
  name: 'command-reconciler',
  dependencies: ['prisma'],
  fastify: '5.x',
});
