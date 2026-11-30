import { resolveStateMode } from '@routly/shared';
import { describe, expect, it } from 'vitest';
import type { NormalizedMessage } from '../../../types/index.js';
import type { BaseCalculator } from '../../calculators/BaseCalculator.js';
import { fuelCalculator } from '../../calculators/FuelCalculator.js';
import { harshEventCalculator } from '../../calculators/HarshEventCalculator.js';
import type { MergedEventConfig } from '../../events/eventConfigTypes.js';
import { evaluateDynamicEventsBatch } from '../dynamicEvents.batch.js';
import { makeConfig, makeFastify, makeMessage } from './statefulBatch.fakes.js';

/**
 * Harsh driving and fuel fills and drains reach the database from one producer
 * (#288).
 *
 * Both producers run over the same drive, the way ingest runs them: the
 * calculator, and the trigger engine over the rows the seed ships. The engine
 * names an event after its slug in capitals, so a seeded `harsh_braking` that
 * matched would be stored as a second HARSH_BRAKING beside the calculator's.
 */

const at = (seconds: number) => new Date(Date.UTC(2026, 9, 7, 12, 0, seconds)).toISOString();

/**
 * Four seconds apart, from a tracker that also reports its accelerometer under
 * the parameter names the seeded thresholds read: away hard, a sharp turn, a
 * hard stop. The calculator sees each from speed and heading alone.
 */
const harshDrive = [
  makeMessage(at(0), { speed: 20, course: 0 }),
  makeMessage(at(4), { speed: 60, course: 0, rawData: { acceleration: 2.8 } }),
  makeMessage(at(8), { speed: 60, course: 60, rawData: { lateral_acceleration: 4.4 } }),
  makeMessage(at(12), { speed: 10, course: 60, rawData: { deceleration: 3.5 } }),
];

/** Standing, two minutes apart: a 60 L fill, a while full, then 60 L gone at once. */
const fuelDrive = [100, 100, 100, 100, 100, 100, 160, 160, 160, 160, 160, 160, 100, 100].map(
  (litres, step) => makeMessage(at(step * 120), { speed: 0, fuelLevel: litres })
);

function calculatorTypes(calculator: BaseCalculator, messages: NormalizedMessage[]): string[] {
  let state = calculator.getInitialState();
  const types: string[] = [];
  for (const message of messages) {
    const result = calculator.process(message, 'v1', state);
    types.push(...result.events.map((event) => event.type));
    state = result.newState;
  }
  return types;
}

/** The rows as `prisma/seed/eventCategories.ts` writes them, with no stored state mode. */
const seeded = (slug: string, triggerType: MergedEventConfig['triggerType'], trigger: object) =>
  makeConfig({
    id: `cfg-${slug}`,
    slug,
    name: slug,
    triggerType,
    isSystem: true,
    stateMode: resolveStateMode(triggerType, null),
    effectiveTriggerConfig: trigger as Record<string, unknown>,
  });

const HARSH_ROWS = [
  seeded('harsh_acceleration', 'THRESHOLD', { field: 'acceleration', operator: 'gt', value: 2.5 }),
  seeded('harsh_braking', 'THRESHOLD', { field: 'deceleration', operator: 'gt', value: 3.0 }),
  seeded('harsh_cornering', 'THRESHOLD', {
    field: 'lateral_acceleration',
    operator: 'gt',
    value: 2.0,
  }),
];

const leap = (direction: 'increase' | 'decrease') => ({
  sensor: 'fuel_level',
  direction,
  minChange: 10,
  maxInterval: 300,
});
const FUEL_ROWS = [
  seeded('fuel_fill', 'SENSOR_LEAP', leap('increase')),
  seeded('fuel_drain', 'SENSOR_LEAP', leap('decrease')),
];

async function engineEvents(configs: MergedEventConfig[], messages: NormalizedMessage[]) {
  const { fastify } = makeFastify(configs, []);
  return evaluateDynamicEventsBatch(fastify, ['v1'], new Map([['v1', messages]]));
}

const countOf = (types: string[], type: string) => types.filter((t) => t === type).length;

describe('one harsh manoeuvre', () => {
  it('records exactly one event each, from the harsh calculator', async () => {
    const dynamic = await engineEvents(HARSH_ROWS, harshDrive);
    const types = [
      ...calculatorTypes(harshEventCalculator, harshDrive),
      ...dynamic.map((e) => e.type),
    ];

    for (const type of ['HARSH_ACCELERATION', 'HARSH_CORNERING', 'HARSH_BRAKING']) {
      expect(countOf(types, type), type).toBe(1);
    }
    expect(dynamic).toEqual([]);
  });

  it('still fires a custom type on the accelerometer, once', async () => {
    const custom = makeConfig({
      id: 'cfg-hard-stop',
      slug: 'hard_stop_sensor',
      effectiveTriggerConfig: { field: 'deceleration', operator: 'gt', value: 3.0 },
    });

    const dynamic = await engineEvents([custom], harshDrive);

    expect(dynamic.map((e) => e.type)).toEqual(['HARD_STOP_SENSOR']);
  });
});

describe('one fill and one drain', () => {
  it('records exactly one of each, from the fuel calculator', async () => {
    const dynamic = await engineEvents(FUEL_ROWS, fuelDrive);
    const types = [...calculatorTypes(fuelCalculator, fuelDrive), ...dynamic.map((e) => e.type)];

    expect(countOf(types, 'FUEL_FILL')).toBe(1);
    expect(countOf(types, 'FUEL_DRAIN')).toBe(1);
    expect(dynamic).toEqual([]);
  });
});
