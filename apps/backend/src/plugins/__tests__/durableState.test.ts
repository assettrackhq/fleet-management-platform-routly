import { describe, expect, it, vi } from 'vitest';
import { createInMemoryRedisMock } from '../redis/inMemoryRedis.js';
import { createStateManager } from '../redis/state.js';
import type { DurableState, DurableStates } from '../redis/types.js';

/**
 * Calculator state used to live only in Redis, so a flush dropped every open
 * trip and stop without a trace. These pin the durable half: one write per
 * batch however many stages wrote, a restore into an empty Redis, and an
 * outage of the durable store that never fails ingest.
 */

const log = { warn: vi.fn() } as never;

function fakeStore(rows: DurableState[] = []) {
  const saved: DurableState[][] = [];
  const store: DurableStates = {
    save: vi.fn(async (batch) => {
      saved.push(batch);
    }),
    remove: vi.fn(async () => undefined),
    loadPage: vi.fn(async (after) => (after ? [] : rows)),
  };
  return { store, saved };
}

describe('durable calculator state', () => {
  it('writes one statement for a batch however many stages wrote', async () => {
    const { store, saved } = fakeStore();
    const manager = createStateManager(createInMemoryRedisMock(), log);
    manager.attachDurable(store);

    await manager.batchDurableWrites(async () => {
      await manager.setStatesBatch([
        { calculatorName: 'interval:idle', deviceKey: 'v1', state: { n: 1 } },
      ]);
      await manager.setStatesBatch([
        { calculatorName: 'interval:idle', deviceKey: 'v1', state: { n: 2 } },
        { calculatorName: 'interval:stop', deviceKey: 'v1', state: { n: 3 }, ttlSeconds: 60 },
      ]);
    });

    expect(saved).toHaveLength(1);
    expect(saved[0].map((row) => [row.calculatorName, row.state])).toEqual([
      ['interval:idle', { n: 2 }],
      ['interval:stop', { n: 3 }],
    ]);
    expect(saved[0][1].expiresAt).toBeInstanceOf(Date);
  });

  it('refills an empty Redis before the first read', async () => {
    const { store } = fakeStore([
      {
        calculatorName: 'interval:idle',
        deviceKey: 'v1',
        state: { openedAt: '2026-10-22T08:00:00Z' },
        expiresAt: new Date(Date.now() + 3_600_000),
      },
    ]);
    const manager = createStateManager(createInMemoryRedisMock(), log);
    manager.attachDurable(store);

    const states = await manager.getStatesBatch(['interval:idle'], ['v1']);

    expect(states.get('v1')?.get('interval:idle')).toEqual({ openedAt: '2026-10-22T08:00:00Z' });
  });

  it('does not refill again once Redis is complete', async () => {
    const { store } = fakeStore();
    const manager = createStateManager(createInMemoryRedisMock(), log);
    manager.attachDurable(store);

    await manager.getStatesBatch(['interval:idle'], ['v1']);
    await manager.getStatesBatch(['interval:idle'], ['v2']);

    expect(store.loadPage).toHaveBeenCalledTimes(1);
  });

  it('keeps ingesting when the durable store is down', async () => {
    const { store } = fakeStore();
    store.save = vi.fn(async () => {
      throw new Error('connection refused');
    });
    const manager = createStateManager(createInMemoryRedisMock(), log);
    manager.attachDurable(store);

    await expect(
      manager.batchDurableWrites(() =>
        manager.setStatesBatch([{ calculatorName: 'interval:idle', deviceKey: 'v1', state: 1 }])
      )
    ).resolves.toBeUndefined();
    expect(
      (await manager.getStatesBatch(['interval:idle'], ['v1'])).get('v1')?.get('interval:idle')
    ).toBe(1);
  });
});
