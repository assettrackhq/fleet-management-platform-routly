import { beforeEach, describe, expect, it, vi } from 'vitest';
import { evaluateDynamicEventsBatch } from '../dynamicEvents.batch.js';
import { makeConfig, makeFastify, makeMessage } from './statefulBatch.fakes.js';

/**
 * The batch evaluator over a fake fastify: what the hot path actually writes
 * for a stateful condition, and whether the geofence evaluator still gets the
 * state it mutates. Both are behaviours a unit test on the transition helper
 * cannot see, because they live in how the batch wires the pieces together.
 */

describe('evaluateDynamicEventsBatch, stateful conditions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('writes a closed interval when the condition opens and closes inside one batch', async () => {
    const { fastify, recorded } = makeFastify([makeConfig()], []);
    const messages = [
      makeMessage('2026-10-07T12:00:00Z', { speed: 100 }),
      makeMessage('2026-10-07T12:00:30Z', { speed: 10 }),
    ];

    await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', messages]]));

    expect(recorded.created).toHaveLength(1);
    expect(recorded.created[0]?.begin).toEqual(new Date('2026-10-07T12:00:00Z'));
    // The stint ended inside the batch: a row left open here stays open for
    // ever, and the vehicle wears the state on the live map until somebody
    // deletes it by hand.
    expect(recorded.created[0]?.end).toEqual(new Date('2026-10-07T12:00:30Z'));
  });

  it('still opens an interval left open at the end of the batch', async () => {
    const { fastify, recorded } = makeFastify([makeConfig()], []);
    const messages = [
      makeMessage('2026-10-07T12:00:00Z', { speed: 100 }),
      makeMessage('2026-10-07T12:00:30Z', { speed: 120 }),
    ];

    await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', messages]]));

    expect(recorded.created).toHaveLength(1);
    expect(recorded.created[0]?.end ?? null).toBeNull();
  });

  it('closes the row a previous batch left open', async () => {
    const { fastify, recorded } = makeFastify([makeConfig()], [{ id: 'act-1', type: 'overspeed' }]);
    const messages = [makeMessage('2026-10-07T12:00:30Z', { speed: 10 })];

    await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', messages]]));

    expect(recorded.created).toHaveLength(0);
    expect(recorded.updated).toEqual([{ id: 'act-1', end: new Date('2026-10-07T12:00:30Z') }]);
  });

  it('keeps geofence state across the messages of one batch', async () => {
    const config = makeConfig({
      id: 'cfg-gf',
      slug: 'in-depot',
      triggerType: 'GEOFENCE',
      stateMode: 'POINT',
      effectiveTriggerConfig: { geofenceId: 'gf-1', mode: 'inside' },
    });
    const { fastify, recorded } = makeFastify([config], []);
    const messages = [
      makeMessage('2026-10-07T12:00:00Z', { lat: 40, lon: -74 }),
      makeMessage('2026-10-07T12:00:30Z', { lat: 40, lon: -74 }),
      makeMessage('2026-10-07T12:01:00Z', { lat: 40, lon: -74 }),
    ];

    const events = await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', messages]]));

    // Entry is one transition, not one per message: the evaluator mutates the
    // state it is handed, so it must be handed the same object every message.
    expect(events).toHaveLength(1);
    const geofenceState = recorded.persistedStates.find((update) =>
      update.calculatorName.includes('geofence')
    );
    expect(geofenceState?.state.inside).toBe(true);
  });
});
