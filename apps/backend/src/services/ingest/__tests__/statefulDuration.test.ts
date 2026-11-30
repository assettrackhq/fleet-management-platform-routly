import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { evaluateDynamicEventsBatch } from '../dynamicEvents.batch.js';
import { durationStateKey } from '../dynamicEvents.keys.js';
import { makeConfig, makeFastify, makeMessage } from './statefulBatch.fakes.js';

/**
 * A stateful DURATION with a non-zero minDuration is a state only once the
 * condition has held that long: a shorter stint writes no row, a longer one
 * opens its row on the firing message, dated from when the condition turned true.
 */

const config = makeConfig({
  slug: 'long-overspeed',
  triggerType: 'DURATION',
  effectiveTriggerConfig: {
    condition: { field: 'speed', operator: 'gt', value: 90 },
    minDuration: 120,
  },
});

const ON = { speed: 100 };
const OFF = { speed: 10 };
const T0 = '2026-10-07T12:00:00Z';
const T60 = '2026-10-07T12:01:00Z';
const T120 = '2026-10-07T12:02:00Z';
const T180 = '2026-10-07T12:03:00Z';

function run(fastify: FastifyInstance, messages: ReturnType<typeof makeMessage>[]) {
  return evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', messages]]));
}

describe('stateful DURATION with minDuration', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('writes no row for a stint shorter than minDuration', async () => {
    const { fastify, recorded } = makeFastify([config], []);

    const events = await run(fastify, [
      makeMessage(T0, ON),
      makeMessage(T60, ON),
      makeMessage(T120, OFF),
    ]);

    expect(recorded.created).toHaveLength(0);
    expect(recorded.updated).toHaveLength(0);
    expect(events).toHaveLength(0);
  });

  it('opens no row while a stint is still shorter than minDuration', async () => {
    const { fastify, recorded } = makeFastify([config], []);

    await run(fastify, [makeMessage(T0, ON), makeMessage(T60, ON)]);

    expect(recorded.created).toHaveLength(0);
  });

  it('opens the row once minDuration has held, dated from when the condition turned true', async () => {
    const { fastify, recorded } = makeFastify([config], []);

    const events = await run(fastify, [
      makeMessage(T0, ON),
      makeMessage(T60, ON),
      makeMessage(T120, ON),
      makeMessage(T180, ON),
    ]);

    expect(recorded.created).toEqual([
      {
        organizationId: 'org-1',
        vehicleId: 'v1',
        type: 'long-overspeed',
        begin: new Date(T0),
        end: null,
        severity: 'LOW',
      },
    ]);
    expect(events.map((event) => event.timestamp)).toEqual([new Date(T120)]);
  });

  it('writes a long stint that also ends inside the batch as one closed row', async () => {
    const { fastify, recorded } = makeFastify([config], []);

    await run(fastify, [makeMessage(T0, ON), makeMessage(T120, ON), makeMessage(T180, OFF)]);

    expect(recorded.created).toEqual([
      {
        organizationId: 'org-1',
        vehicleId: 'v1',
        type: 'long-overspeed',
        begin: new Date(T0),
        end: new Date(T180),
        severity: 'LOW',
      },
    ]);
  });

  it('dates the row from a start a previous batch recorded', async () => {
    const { fastify, recorded } = makeFastify([config], []);
    vi.mocked(fastify.stateManager.getStatesBatch).mockResolvedValueOnce(
      new Map([['v1', new Map([[durationStateKey(config.id), { since: T0, fired: false }]])]])
    );

    await run(fastify, [makeMessage(T120, ON)]);

    expect(recorded.created).toEqual([
      {
        organizationId: 'org-1',
        vehicleId: 'v1',
        type: 'long-overspeed',
        begin: new Date(T0),
        end: null,
        severity: 'LOW',
      },
    ]);
  });
});
