import Fastify, { type FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as partitions from '../../services/partitions.js';
import * as retention from '../../services/retention.js';
import retentionSchedulerPlugin from '../retentionScheduler.js';

/**
 * `RETENTION_RULES` said for months how long an audit line, a webhook delivery
 * and a notification are kept, and nothing read it: the only caller was an
 * admin endpoint somebody had to press. A policy that never runs is worse than
 * none — the tables it describes look governed and grow anyway.
 */

const ORIGINAL = process.env.RETENTION_ENABLED;

/** The scheduler names prisma as a dependency; fastify checks the name. */
const prismaStub = fp(
  async (app) => {
    app.decorate('prisma', {} as never);
  },
  { name: 'prisma' }
);

async function build(redis?: unknown): Promise<FastifyInstance> {
  const app = Fastify({ logger: false });
  await app.register(prismaStub);
  if (redis) app.decorate('redis', redis as never);
  await app.register(retentionSchedulerPlugin);
  return app;
}

afterEach(async () => {
  if (ORIGINAL === undefined) delete process.env.RETENTION_ENABLED;
  else process.env.RETENTION_ENABLED = ORIGINAL;
  vi.restoreAllMocks();
});

describe('the retention scheduler', () => {
  let prune: ReturnType<typeof vi.spyOn>;
  let ensure: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    ensure = vi.spyOn(partitions, 'ensurePartitions').mockResolvedValue([]);
    prune = vi.spyOn(retention, 'prune').mockResolvedValue([{ table: 'AuditLog', deleted: 3 }]);
  });

  it('deletes nothing while the operator has not opted in', async () => {
    delete process.env.RETENTION_ENABLED;
    const app = await build();

    await app.runRetention();

    expect(prune).not.toHaveBeenCalled();
    await app.close();
  });

  it('still makes the partitions ahead of the data when nothing is pruned', async () => {
    delete process.env.RETENTION_ENABLED;
    const app = await build();

    await app.runRetention();

    expect(ensure).toHaveBeenCalled();
    await app.close();
  });

  it('prunes once enabled', async () => {
    process.env.RETENTION_ENABLED = 'true';
    const app = await build();

    await app.runRetention();

    expect(prune).toHaveBeenCalledOnce();
    await app.close();
  });

  /**
   * Two instances behind the same Redis must not both delete: the second claim
   * of the day fails and that instance simply does nothing.
   */
  it('runs on the instance that claims the day, and not on the other', async () => {
    process.env.RETENTION_ENABLED = 'true';
    let claimed = false;
    const redis = {
      set: vi.fn(async () => {
        if (claimed) return null;
        claimed = true;
        return 'OK';
      }),
    };

    const first = await build(redis);
    const second = await build(redis);

    await first.runRetention();
    await second.runRetention();

    expect(prune).toHaveBeenCalledOnce();
    await first.close();
    await second.close();
  });

  it('survives a prune that throws, rather than taking the process with it', async () => {
    process.env.RETENTION_ENABLED = 'true';
    prune.mockRejectedValue(new Error('database went away'));
    const app = await build();

    await expect(app.runRetention()).resolves.toBeUndefined();
    await app.close();
  });
});
