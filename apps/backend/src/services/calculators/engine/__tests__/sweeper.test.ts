import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PartitionedState } from '../partitions.js';
import { IntervalSweeper } from '../sweeper.js';

/**
 * `CalculatorRunner.finish` had zero call sites: an interval still open when
 * messages stopped never became a row and the Redis TTL deleted it silently.
 * These pin the sweeper that now calls it — stale states flush at the last
 * active message, fresh ones are left alone.
 */

const { getProfilesMock } = vi.hoisted(() => ({ getProfilesMock: vi.fn() }));

vi.mock('../../../analysis-config/AnalysisProfileService.js', () => ({
  AnalysisProfileService: class {
    getProfiles = getProfilesMock;
  },
}));

function calculator(overrides: Record<string, unknown> = {}) {
  return {
    severity: 'LOW',
    isEnabled: true,
    partitionBy: null,
    selectors: [{ type: 'expression', expr: '$speed > 3' }],
    behavior: { minActiveS: 0, maxInactiveS: 60, minDurationS: 0 },
    counters: [{ type: 'duration', as: 'duration' }],
    notifications: { onStart: null, onEnd: null },
    ...overrides,
  };
}

function setup(partitioned: PartitionedState) {
  const findManyVehicles = vi.fn(async () => [{ id: 'veh_1' }] as never);
  const findAssignments = vi.fn(async () => [] as never);
  const createMany = vi.fn(async (..._args: unknown[]) => ({ count: 1 }));
  const getStatesBatch = vi.fn(
    async () => new Map([['veh_1', new Map([['interval:trip', partitioned]])]]) as never
  );
  const setStatesBatch = vi.fn(async (..._args: unknown[]): Promise<void> => {});
  const fastify = {
    prisma: {
      vehicle: { findMany: findManyVehicles },
      driverAssignment: { findMany: findAssignments },
      activity: { createMany },
    },
    stateManager: { getStatesBatch, setStatesBatch },
    log: { info() {}, warn() {}, error() {}, debug() {} },
  } as unknown as FastifyInstance;
  return { fastify, createMany, setStatesBatch };
}

const NOW = new Date('2026-08-26T12:00:00Z');
const TWO_HOURS_AGO = new Date('2026-08-26T10:00:00Z').toISOString();

beforeEach(() => {
  vi.clearAllMocks();
  getProfilesMock.mockResolvedValue(new Map([['veh_1', { config: { trip: calculator() } }]]));
});

describe('IntervalSweeper', () => {
  it('flushes a state idle past maxInactiveS, ending at the last active message', async () => {
    const { fastify, createMany, setStatesBatch } = setup({
      '': { openedAt: TWO_HOURS_AGO, lastActiveAt: TWO_HOURS_AGO },
    });

    const result = await new IntervalSweeper(fastify).sweep(NOW);

    expect(result).toEqual({ vehiclesChecked: 1, intervalsWritten: 1 });
    expect(createMany).toHaveBeenCalledTimes(1);
    const rows = createMany.mock.calls[0]?.[0] as unknown as {
      data: Array<{ begin: Date; end: Date }>;
    };
    expect(rows.data[0].begin.toISOString()).toBe(TWO_HOURS_AGO);
    // Ends when the vehicle was last seen, not when the sweep noticed: two
    // hours of silence are not a two-hour trip.
    expect(rows.data[0].end.toISOString()).toBe(TWO_HOURS_AGO);

    // The cleared state is written back — otherwise every sweep would close
    // the same interval again.
    expect(setStatesBatch).toHaveBeenCalledTimes(1);
    const writes = setStatesBatch.mock.calls[0]?.[0] as unknown as Array<{
      state: PartitionedState;
    }>;
    expect(writes[0].state).toEqual({});
  });

  it('leaves an interval idle inside its window alone', async () => {
    const { fastify, createMany, setStatesBatch } = setup({
      '': {
        openedAt: TWO_HOURS_AGO,
        lastActiveAt: new Date(NOW.getTime() - 10_000).toISOString(),
      },
    });
    getProfilesMock.mockResolvedValue(
      new Map([['veh_1', { config: { trip: calculator({ behavior: { maxInactiveS: 600 } }) } }]])
    );

    const result = await new IntervalSweeper(fastify).sweep(NOW);

    expect(result).toEqual({ vehiclesChecked: 1, intervalsWritten: 0 });
    expect(createMany).not.toHaveBeenCalled();
    expect(setStatesBatch).not.toHaveBeenCalled();
  });

  it('clears the state even when the interval is dropped below minDurationS', async () => {
    const { fastify, createMany, setStatesBatch } = setup({
      '': { openedAt: TWO_HOURS_AGO, lastActiveAt: TWO_HOURS_AGO },
    });
    getProfilesMock.mockResolvedValue(
      new Map([['veh_1', { config: { trip: calculator({ behavior: { minDurationS: 3600 } }) } }]])
    );

    const result = await new IntervalSweeper(fastify).sweep(NOW);

    expect(result.intervalsWritten).toBe(0);
    expect(createMany).not.toHaveBeenCalled();
    expect(setStatesBatch).toHaveBeenCalledTimes(1);
  });

  it('finish mutates the state so the caller can persist it', async () => {
    const { CalculatorRunner } = await import('../runner.js');
    const { calculatorSchema } = await import('../schema.js');
    const runner = new CalculatorRunner(calculatorSchema.parse({ slug: 'trip', ...calculator() }));
    const state = { openedAt: TWO_HOURS_AGO, lastActiveAt: TWO_HOURS_AGO };

    const interval = runner.finish(state, new Date(TWO_HOURS_AGO));

    expect(interval).not.toBeNull();
    // Previously `finish` closed a copy and discarded it, so the open state
    // survived and every caller would have closed the same interval twice.
    expect(state.openedAt).toBeUndefined();
  });
});
