import type { TriggerType } from '@prisma/client';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NormalizedMessage } from '../../../types/index.js';
import { evaluateDynamicEventsBatch } from '../dynamicEvents.batch.js';
import { makeConfig, makeFastify, makeMessage } from './statefulBatch.fakes.js';

/**
 * Every non-geofence trigger type run as a STATEFUL event through the batch:
 * a true message opens a row, a false one closes the row a previous batch
 * left open, and true-false-true inside one batch writes a closed stint
 * followed by a fresh open one.
 */

interface TriggerCase {
  triggerType: TriggerType;
  triggerConfig: Record<string, unknown>;
  on: Partial<NormalizedMessage>;
  off: Partial<NormalizedMessage>;
}

const CASES: TriggerCase[] = [
  {
    triggerType: 'THRESHOLD',
    triggerConfig: { field: 'speed', operator: 'gt', value: 90 },
    on: { speed: 100 },
    off: { speed: 10 },
  },
  {
    triggerType: 'RANGE',
    triggerConfig: { field: 'speed', min: 0, max: 90, inRange: false },
    on: { speed: 100 },
    off: { speed: 50 },
  },
  {
    triggerType: 'DURATION',
    triggerConfig: {
      condition: { field: 'speed', operator: 'gt', value: 90 },
      minDuration: 0,
    },
    on: { speed: 100 },
    off: { speed: 10 },
  },
  {
    triggerType: 'SENSOR_VALUE',
    triggerConfig: { sensor: 'fuelLevel', operator: 'lt', value: 10 },
    on: { fuelLevel: 5 },
    off: { fuelLevel: 40 },
  },
  {
    triggerType: 'DIGITAL_INPUT',
    triggerConfig: { inputNumber: 1, triggerOn: 'on' },
    on: { rawData: { din: 0b10 } },
    off: { rawData: { din: 0b01 } },
  },
  {
    triggerType: 'EXPRESSION',
    triggerConfig: { expression: 'speed > 90 && ignition' },
    on: { speed: 100, ignition: true },
    off: { speed: 100, ignition: false },
  },
];

const T0 = '2026-10-07T12:00:00Z';
const T1 = '2026-10-07T12:00:30Z';
const T2 = '2026-10-07T12:01:00Z';

describe.each(CASES)('stateful $triggerType', ({ triggerType, triggerConfig, on, off }) => {
  const config = makeConfig({
    slug: 'stateful-case',
    triggerType,
    effectiveTriggerConfig: triggerConfig,
  });

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('opens a row when the condition becomes true', async () => {
    const { fastify, recorded } = makeFastify([config], []);

    const events = await evaluateDynamicEventsBatch(
      fastify,
      ['v1'],
      new Map([['v1', [makeMessage(T0, on), makeMessage(T1, on)]]])
    );

    expect(recorded.created).toEqual([
      {
        organizationId: 'org-1',
        vehicleId: 'v1',
        type: 'stateful-case',
        begin: new Date(T0),
        end: null,
        severity: 'LOW',
      },
    ]);
    // One event per stint: the repeat while open is the same truth restated.
    expect(events).toHaveLength(1);
  });

  it('closes the row a previous batch left open when the condition becomes false', async () => {
    const { fastify, recorded } = makeFastify([config], [{ id: 'act-1', type: 'stateful-case' }]);

    await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', [makeMessage(T1, off)]]]));

    expect(recorded.created).toHaveLength(0);
    expect(recorded.updated).toEqual([{ id: 'act-1', end: new Date(T1) }]);
  });

  it('re-opens a fresh row after closing one inside the same batch', async () => {
    const { fastify, recorded } = makeFastify([config], []);
    const messages = [makeMessage(T0, on), makeMessage(T1, off), makeMessage(T2, on)];

    const events = await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', messages]]));

    expect(recorded.created).toEqual([
      {
        organizationId: 'org-1',
        vehicleId: 'v1',
        type: 'stateful-case',
        begin: new Date(T0),
        end: new Date(T1),
        severity: 'LOW',
      },
      {
        organizationId: 'org-1',
        vehicleId: 'v1',
        type: 'stateful-case',
        begin: new Date(T2),
        end: null,
        severity: 'LOW',
      },
    ]);
    expect(recorded.updated).toHaveLength(0);
    expect(events.map((event) => event.timestamp)).toEqual([new Date(T0), new Date(T2)]);
  });
});

describe('configured eco-driving types', () => {
  const batch = async (config: ReturnType<typeof makeConfig>, speeds: number[]) => {
    const { fastify, recorded } = makeFastify([config], []);
    const messages = speeds.map((speed, i) => makeMessage(`2026-10-23T10:0${i}:00Z`, { speed }));
    await evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', messages]]));
    return recorded.created;
  };

  it('stamps the weight of its severity on the interval it opens, so it scores', async () => {
    const created = await batch(makeConfig({ domain: 'ECO_DRIVING', severity: 'HIGH' }), [100]);

    expect(created).toHaveLength(1);
    expect(created[0].metrics).toEqual({ tier: 3, weight: 3, value: 1 });
  });

  it('writes a point type as an instant interval, scored the same', async () => {
    const created = await batch(
      makeConfig({ domain: 'ECO_DRIVING', stateMode: 'POINT', severity: 'CRITICAL' }),
      [100]
    );

    expect(created).toHaveLength(1);
    expect(created[0].end).toEqual(created[0].begin);
    expect(created[0].metrics).toEqual({ tier: 4, weight: 5, value: 1 });
  });

  it('leaves a type of another domain unscored', async () => {
    const created = await batch(makeConfig({ domain: 'GENERAL', severity: 'HIGH' }), [100]);

    expect(created[0].metrics).toBeUndefined();
  });
});
