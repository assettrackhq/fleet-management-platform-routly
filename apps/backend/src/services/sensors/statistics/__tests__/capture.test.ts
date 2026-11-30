import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import type { IntervalStats, StatWindow } from '../../../../plugins/telemetry/intervalStats.js';
import type { SensorRow } from '../../unit/types.js';
import { capturedSensorValues } from '../capture.js';

const row = (over: Partial<SensorRow>): SensorRow => ({
  id: over.name ?? 'id',
  type: 'analog',
  name: 'sensor',
  index: 1,
  parameter: 'param',
  unit: null,
  calculationTable: [],
  lowerBound: null,
  upperBound: null,
  minValue: null,
  maxValue: null,
  validatorId: null,
  config: {},
  ...over,
});

const stats = (final: number): IntervalStats => ({
  count: 1,
  initial: final,
  final,
  min: final,
  max: final,
  avg: final,
  delta: 0,
  onSeconds: 0,
});

const SENSORS = [
  row({ id: 'f', type: 'fuel_level', name: 'fuelLevel' }),
  row({ id: 't', type: 'temperature', name: 'cold', parameter: 'io_7', unit: '°C' }),
  row({ id: 'd', type: 'door', name: 'door', parameter: 'din', config: { bit: 1 } }),
  row({
    id: 'v',
    type: 'fuel_consumed',
    name: 'burnt',
    parameter: '$a',
    config: { mode: 'virtual' },
  }),
];

function fakeFastify(figures: Record<string, IntervalStats>, ident: string | null = 'imei-1') {
  const windows: StatWindow[] = [];
  const getIntervalStatsByIdent = vi.fn(async (asked: StatWindow[]) => {
    windows.push(...asked);
    return new Map(asked.flatMap((w) => (figures[w.key] ? [[w.key, figures[w.key]]] : [])));
  });
  const fastify = {
    prisma: {
      vehicle: {
        findMany: async () => [
          {
            id: 'veh',
            deviceAssignments:
              ident === null ? [] : [{ device: { ident, provider: null, providerDeviceId: null } }],
            organizationId: 'org',

            ownSensors: true,
            sensors: SENSORS,
          },
        ],
      },
      // The tracker installed in the vehicle for all of time.
      deviceAssignment: {
        findMany: async () =>
          ident === null
            ? []
            : [{ vehicleId: 'veh', beganAt: new Date(0), endedAt: null, device: { ident } }],
      },
    },
    telemetry: { getIntervalStatsByIdent },
  } as unknown as FastifyInstance;
  return { fastify, windows, getIntervalStatsByIdent };
}

const at = new Date('2026-10-20T10:00:00Z');

describe('capturedSensorValues', () => {
  it('reads the last message at or before the event, no older than fifteen minutes', async () => {
    const { fastify, windows } = fakeFastify({ 'e1|fuel_level': stats(42.5), 'e1|door': stats(1) });
    const out = await capturedSensorValues(fastify, [
      { id: 'e1', vehicleId: 'veh', at, types: ['fuel_level', 'door'] },
    ]);
    expect(out.get('e1')).toEqual({
      fuel_level: { value: 42.5, unit: 'L' },
      door: { value: 1, unit: null },
    });
    const fuel = windows.find((w) => w.key === 'e1|fuel_level');
    expect(fuel?.to).toEqual(at);
    expect(fuel?.from).toEqual(new Date('2026-10-20T09:45:00Z'));
  });

  it('captures null when no message fell inside the lookback', async () => {
    const { fastify } = fakeFastify({});
    const out = await capturedSensorValues(fastify, [
      { id: 'e1', vehicleId: 'veh', at, types: ['temperature'] },
    ]);
    expect(out.get('e1')).toEqual({ temperature: { value: null, unit: '°C' } });
  });

  it('reads nothing for a virtual sensor or a type the unit lacks', async () => {
    const { fastify, windows } = fakeFastify({ 'e1|fuel_consumed': stats(9) });
    const out = await capturedSensorValues(fastify, [
      { id: 'e1', vehicleId: 'veh', at, types: ['fuel_consumed', 'load_weight'] },
    ]);
    expect(out.get('e1')).toEqual({
      fuel_consumed: { value: null, unit: 'L' },
      load_weight: { value: null, unit: 'kg' },
    });
    expect(windows).toHaveLength(0);
  });

  // Its ingest never filled the column: a 0 there is "nobody read it" (#324).
  it('reads no speed for an own list without a speed sensor', async () => {
    const { fastify, windows } = fakeFastify({ 'e1|speed': stats(0) });
    const out = await capturedSensorValues(fastify, [
      { id: 'e1', vehicleId: 'veh', at, types: ['speed'] },
    ]);
    expect(out.get('e1')).toEqual({ speed: { value: null, unit: 'km/h' } });
    expect(windows).toHaveLength(0);
  });

  it('asks the store nothing for a unit without an ident, or a moment wanting no types', async () => {
    const { fastify, getIntervalStatsByIdent } = fakeFastify({}, null);
    const out = await capturedSensorValues(fastify, [
      { id: 'e1', vehicleId: 'veh', at, types: ['fuel_level'] },
      { id: 'e2', vehicleId: 'veh', at, types: [] },
    ]);
    expect(out.get('e1')).toEqual({ fuel_level: { value: null, unit: 'L' } });
    expect(out.has('e2')).toBe(false);
    expect(getIntervalStatsByIdent).not.toHaveBeenCalled();
  });
});
