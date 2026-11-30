import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NormalizedMessage } from '../../../../types/index.js';
import { BUILTIN_CALCULATORS } from '../builtins.js';
import { IntervalEngine } from '../IntervalEngine.js';

/**
 * The GPS harsh fallback through the engine itself: what reaches
 * `Activity` when the webhook delivers a vehicle's messages one batch at a
 * time, and when the vehicle has an accelerometer of its own.
 *
 * Only the edges are stubbed — the profile ladder, the sensor mappings and
 * Redis (an in-memory map that round-trips JSON, as Redis does).
 */

let definitions = new Map<string, Record<string, unknown>>();

vi.mock('../../../analysis-config/AnalysisProfileService.js', () => ({
  AnalysisProfileService: class {
    async getProfiles(_kind: string, vehicleIds: string[]) {
      const config = { 'harsh-braking': BUILTIN_CALCULATORS['harsh-braking'] };
      return new Map(vehicleIds.map((id) => [id, { config, maxVersion: 1 }]));
    }
  },
}));

vi.mock('../../../sensors/mappings.js', () => ({
  resolveMappings: async () => definitions,
}));

function message(at: string, speed: number): NormalizedMessage {
  return {
    ident: 'dev-1',
    timestamp: new Date(at),
    lat: 59.33,
    lon: 18.06,
    altitude: 0,
    speed,
    course: 0,
    satellites: 8,
    hdop: 1,
    positionValid: true,
    ignition: true,
    movement: null,
    gsmSignal: 20,
    batteryVoltage: 4,
    externalVoltage: 13,
    fuelLevel: 50,
    mileage: 1000,
    rawData: {},
  };
}

const at = (seconds: number) => new Date(Date.UTC(2026, 7, 26, 10, 0, seconds)).toISOString();

function fakeFastify() {
  const redis = new Map<string, string>();
  const written: Array<{ type: string; begin: Date }> = [];
  const fastify = {
    log: { warn: () => {} },
    prisma: {
      geofence: { findMany: async () => [] },
      driverAssignment: { findMany: async () => [] },
      activity: {
        createMany: async ({ data }: { data: Array<{ type: string; begin: Date }> }) => {
          written.push(...data);
          return { count: data.length };
        },
      },
    },
    stateManager: {
      async getStatesBatch(names: string[], devices: string[]) {
        const out = new Map<string, Map<string, unknown>>();
        for (const device of devices) {
          const perName = new Map<string, unknown>();
          for (const name of names) {
            const raw = redis.get(`${name}:${device}`);
            if (raw) perName.set(name, JSON.parse(raw));
          }
          out.set(device, perName);
        }
        return out;
      },
      async setStatesBatch(
        writes: Array<{ calculatorName: string; deviceKey: string; state: unknown }>
      ) {
        for (const w of writes)
          redis.set(`${w.calculatorName}:${w.deviceKey}`, JSON.stringify(w.state));
      },
    },
  };
  return { fastify: fastify as unknown as FastifyInstance, written };
}

/** Each message its own webhook, each webhook a fresh engine. */
async function oneByOne(fastify: FastifyInstance, speeds: number[]) {
  for (const [i, speed] of speeds.entries()) {
    await new IntervalEngine(fastify).process([
      { vehicleId: 'v1', organizationId: 'o1', messages: [message(at(i), speed)] },
    ]);
  }
}

describe('IntervalEngine GPS harsh fallback', () => {
  beforeEach(() => {
    definitions = new Map();
  });

  it('detects across single-message batches', async () => {
    const { fastify, written } = fakeFastify();
    // 60 → 50 km/h in a second: 2.8 m/s², past the 1.8 braking line.
    await oneByOne(fastify, [60, 50]);
    expect(written.map((r) => r.type)).toEqual(['harsh-braking']);
  });

  it('writes one row for a seven-second brake at 1 Hz', async () => {
    const { fastify, written } = fakeFastify();
    await oneByOne(fastify, [90, 80, 70, 60, 50, 40, 30, 20]);
    expect(written).toHaveLength(1);
    expect(written[0].begin.toISOString()).toBe(at(1));
  });

  it('stands down for a vehicle with a harsh sensor, even on messages without it', async () => {
    definitions = new Map([
      ['v1', { harshEvent: { type: 'measurement', sources: ['io_253'], scale: 1, offset: 0 } }],
    ]);
    const { fastify, written } = fakeFastify();
    await oneByOne(fastify, [60, 50]);
    expect(written).toEqual([]);
  });
});
