import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { IntervalSweeper } from 'fleet-telematics-analytics';
import { routlyJobContext } from '../services/calculators/routlyContext.js';

/**
 * The timer behind `CalculatorRunner.finish`.
 *
 * Every other interval closes on a message. One still open when messages stop
 * — a decommissioned tracker, a removed SIM — has no message coming, so
 * without this the 36h Redis TTL deletes its state without writing a row.
 * Fifteen minutes bounds the loss window without working the database: the
 * sweep reads one state document per calculator per vehicle and writes only
 * the ones it closed something in.
 */
const TICK_MS = 15 * 60 * 1000;

async function intervalSweeperPlugin(fastify: FastifyInstance): Promise<void> {
  const tick = async () => {
    try {
      const result = await new IntervalSweeper(routlyJobContext(fastify)).sweep();
      if (result.intervalsWritten > 0) {
        fastify.log.info(result, 'Interval sweeper flushed stale intervals');
      }
    } catch (error) {
      // A failing tick must never take the process down with it.
      fastify.log.error({ err: error }, 'Interval sweeper tick failed');
    }
  };

  const timer = setInterval(tick, TICK_MS);
  timer.unref();

  fastify.addHook('onClose', async () => clearInterval(timer));
  fastify.decorate('runIntervalSweep', tick);
}

declare module 'fastify' {
  interface FastifyInstance {
    /** Exposed so a test or an operator can run it without waiting. */
    runIntervalSweep: () => Promise<void>;
  }
}

export default fp(intervalSweeperPlugin, {
  name: 'interval-sweeper',
  dependencies: ['prisma'],
  fastify: '5.x',
});
