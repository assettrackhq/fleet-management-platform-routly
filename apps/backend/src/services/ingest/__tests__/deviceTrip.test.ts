import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_TRIP_PROFILE } from '../../analysis-config/tripProfile.js';
import { makeMessage } from '../../calculators/__tests__/helpers.js';
import type { SensorDefinitions } from '../../sensors/definitions.js';
import { readTripSignals, resolveDeviceTrip } from '../deviceTrip.js';

/** Trip settings reach ingest through the cached device index (#115). */

const definitions = {
  key_switch: { type: 'digital', sources: ['din2'], invert: false },
  private_use: { type: 'digital', sources: ['din3'], invert: false },
} as unknown as SensorDefinitions;

function fastifyWith(layers: Record<string, Record<string, unknown>>) {
  return {
    analysisProfile: {
      getProfiles: vi.fn(async (_kind: string, ids: string[]) => {
        return new Map(
          ids.map((id) => [
            id,
            layers[id]
              ? { config: { ...DEFAULT_TRIP_PROFILE, ...layers[id] }, appliedLayerIds: ['p@1'] }
              : { config: DEFAULT_TRIP_PROFILE, appliedLayerIds: [] },
          ])
        );
      }),
    },
    log: { warn: vi.fn() },
  } as unknown as FastifyInstance;
}

const unit = (id: string, assetClass = 'POWERED') => ({
  id,
  organizationId: 'o1',
  assetClass,

  definitions,
  fromSensors: true,
});

describe('resolveDeviceTrip', () => {
  it('leaves a unit nobody configured on the defaults', async () => {
    const result = await resolveDeviceTrip(fastifyWith({}), [unit('v1')]);
    expect(result.has('v1')).toBe(false);
  });

  it('carries a configured profile and the sensors the unit really has', async () => {
    const fastify = fastifyWith({
      v1: { ignitionSensor: 'key_switch', privateSensor: 'gone' },
      v2: { ignitionSensor: 'key_switch', detection: ['ignition'] },
    });
    const result = await resolveDeviceTrip(fastify, [unit('v1'), unit('v2', 'UNPOWERED')]);
    expect(result.get('v1')?.tripSensors).toEqual({ ignition: 'key_switch' });
    // A trailer reads no ignition, whatever its layer says.
    expect(result.get('v2')?.trip?.detection).toEqual(['speed']);
    expect(result.get('v2')?.tripSensors).toBeUndefined();
  });
});

describe('readTripSignals', () => {
  it('reads the chosen sensors as switches', () => {
    const message = makeMessage({ rawData: { din2: 1, din3: 0 } });
    expect(
      readTripSignals(message, { ignition: 'key_switch', privateUse: 'private_use' }, definitions)
    ).toEqual({ ignition: true, privateUse: false });
    expect(readTripSignals(makeMessage({}), { privateUse: 'private_use' }, definitions)).toEqual({
      privateUse: null,
    });
  });
});
