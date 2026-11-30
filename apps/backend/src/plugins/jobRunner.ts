import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { config } from '../config/env.js';
import { createJobRunner, type SweepSummary, sweepJobs } from '../services/jobs/index.js';

/**
 * Starts the `/v1/jobs` worker once the server is ready.
 *
 * It polls rather than listens: a job created on another instance is picked up
 * within `POLL_MS`, and one created here is started at once through `wake()`.
 * The sweeper runs on its own, slower timer (see `services/jobs/sweeper.ts`).
 *
 * Off under `NODE_ENV=test` unless `JOB_RUNNER=true`, so a unit test never
 * finds a timer it did not ask for; the integration tests drive `tick()` and
 * `sweep()` by hand. `JOB_RUNNER=false` turns it off anywhere, for an instance
 * that should serve the API and leave the work to others.
 */

const POLL_MS = 2_000;
const SWEEP_MS = 60_000;
const CONCURRENCY = 2;

async function jobRunnerPlugin(fastify: FastifyInstance): Promise<void> {
  const runner = createJobRunner(fastify, CONCURRENCY);
  const enabled = config.JOB_RUNNER;

  fastify.decorate('jobs', {
    tick: () => runner.tick(),
    sweep: (now?: Date) => sweepJobs(fastify.prisma, now),
    wake: () => {
      if (enabled) runner.poll();
    },
  });

  if (!enabled) return;

  const timers: NodeJS.Timeout[] = [];
  fastify.addHook('onReady', async () => {
    const sweep = () =>
      sweepJobs(fastify.prisma).catch((error: unknown) =>
        fastify.log.error({ err: error }, 'Job sweep failed')
      );
    timers.push(
      setInterval(() => runner.poll(), POLL_MS),
      setInterval(sweep, SWEEP_MS)
    );
    for (const timer of timers) timer.unref();
    runner.poll();
  });

  // Jobs still running are not awaited: the sweeper fails them on whichever
  // instance looks next, and the client creates them again.
  fastify.addHook('onClose', async () => {
    for (const timer of timers) clearInterval(timer);
  });
}

declare module 'fastify' {
  interface FastifyInstance {
    jobs: {
      /** Run queued jobs into the free slots and wait for them. */
      tick: () => Promise<void>;
      /** Delete expired jobs and fail abandoned ones. */
      sweep: (now?: Date) => Promise<SweepSummary>;
      /** Start a just-created job now rather than at the next poll. */
      wake: () => void;
    };
  }
}

export default fp(jobRunnerPlugin, {
  name: 'job-runner',
  dependencies: ['prisma'],
  fastify: '5.x',
});
