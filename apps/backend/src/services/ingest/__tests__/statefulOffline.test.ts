import { beforeEach, describe, expect, it, vi } from 'vitest';
import { evaluateDynamicEventsBatch } from '../dynamicEvents.batch.js';
import { makeFastify, makeMessage } from './statefulBatch.fakes.js';

/**
 * The offline row the monitor opened, closed by the vehicle's next message
 * through the batch's one open-Activity lookup.
 */

const BEGIN = new Date('2026-10-07T12:00:00Z');

describe('evaluateDynamicEventsBatch, offline', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('closes an open offline row at the first message newer than its begin', async () => {
    const { fastify, recorded } = makeFastify([], [{ id: 'off-1', type: 'offline', begin: BEGIN }]);
    const messages = [
      makeMessage('2026-10-07T12:40:00Z'),
      makeMessage('2026-10-07T12:30:00Z'),
      makeMessage('2026-10-07T12:00:00Z'),
    ];

    await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', messages]]));

    expect(recorded.updated).toEqual([{ id: 'off-1', end: new Date('2026-10-07T12:30:00Z') }]);
    expect(recorded.created).toHaveLength(0);
  });

  it('leaves it open on a redelivered batch no newer than its begin', async () => {
    const { fastify, recorded } = makeFastify([], [{ id: 'off-1', type: 'offline', begin: BEGIN }]);
    const messages = [makeMessage('2026-10-07T11:59:00Z'), makeMessage('2026-10-07T12:00:00Z')];

    await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', messages]]));

    expect(recorded.updated).toHaveLength(0);
  });
});
