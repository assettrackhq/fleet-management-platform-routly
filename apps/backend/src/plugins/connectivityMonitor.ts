import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { ConnectivityMonitor } from 'fleet-telematics-analytics';
import { routlyJobContext } from '../services/calculators/routlyContext.js';

/**
 * The timer behind the connectivity calculator.
 *
 * Every other calculator reacts to a message. This one reacts to their absence,
 * and absence does not arrive — so something has to ask. A minute is fine: the
 * shortest threshold worth setting is minutes, and the interval it opens is
 * backdated to the last message rather than to the moment the timer noticed, so
 * the cadence does not show up in the data.
 */
const TICK_MS = 60 * 1000;

async function connectivityMonitorPlugin(fastify: FastifyInstance): Promise<void> {
  const monitor = new ConnectivityMonitor(routlyJobContext(fastify));

  const tick = async () => {
    try {
      const result = await monitor.run();
      if (result.opened > 0 || result.closed > 0) {
        fastify.log.debug(result, 'Connectivity monitor');
      }
    } catch (error) {
      // A failing tick must never take the process down with it.
      fastify.log.error({ err: error }, 'Connectivity monitor tick failed');
    }
  };

  const timer = setInterval(tick, TICK_MS);
  timer.unref();

  fastify.addHook('onClose', async () => clearInterval(timer));
  fastify.decorate('runConnectivityMonitor', tick);
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Exposed so a test or an operator can run it without waiting a minute. */
    runConnectivityMonitor: () => Promise<void>;
  }
}

export default fp(connectivityMonitorPlugin, {
  name: 'connectivity-monitor',
  dependencies: ['prisma'],
  fastify: '5.x',
});
