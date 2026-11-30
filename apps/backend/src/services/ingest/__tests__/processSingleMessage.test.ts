import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it } from 'vitest';
import type { ActiveDriverState } from '../../../plugins/redis/types.js';
import type { NormalizedMessage } from '../../../types/index.js';
import type { MessageContext } from '../../calculators/index.js';
import { resetDriverIdentificationService } from '../../drivers/DriverIdentificationService.js';

const ORG_ID = 'org-1';
const VEHICLE_ID = 'vehicle-1';
const DEVICE_KEY = 'dev-123';
const DRIVER_KEY = 'IBUTTON-1';
const DRIVER_ID = 'driver-keyholder';

function makeContext(overrides: Partial<NormalizedMessage> = {}): MessageContext {
  const message: NormalizedMessage = {
    deviceId: DEVICE_KEY,
    timestamp: new Date('2024-04-01T08:00:00Z'),
    lat: 40,
    lon: -74,
    altitude: null,
    speed: 30,
    course: null,
    satellites: null,
    hdop: null,
    positionValid: true,
    ignition: true,
    movement: null,
    gsmSignal: null,
    batteryVoltage: null,
    externalVoltage: null,
    fuelLevel: null,
    mileage: null,
    driverKey: DRIVER_KEY,
    rawData: {},
    ...overrides,
  };
  return { message, vehicleId: VEHICLE_ID, organizationId: ORG_ID, deviceKey: DEVICE_KEY };
}

interface Captured {
  activeDriverWrites: Array<{ vehicleId: string; state: ActiveDriverState }>;
}

function makeFastify(captured: Captured, driverKeyResolves: boolean): FastifyInstance {
  return {
    log: { info: () => {}, warn: () => {}, error: () => {}, debug: () => {} },
    prisma: {
      driver: {
        // DriverIdentificationService.resolveBatch queries active drivers by key.
        findMany: async () => (driverKeyResolves ? [{ id: DRIVER_ID, driverKey: DRIVER_KEY }] : []),
      },
    },
    stateManager: {
      getStatesBatch: async () => new Map(),
      setStatesBatch: async () => {},
      setActiveDriversBatch: async (
        updates: Array<{ vehicleId: string; state: ActiveDriverState }>
      ) => {
        captured.activeDriverWrites.push(...updates);
      },
    },
    geofenceConfig: {
      loadGeofencesForVehicles: async () => new Map(),
    },
    // eventConfig intentionally omitted -> dynamic events skipped.
  } as unknown as FastifyInstance;
}

describe('processSingleMessage (BUG #6: single-message driver identification)', () => {
  beforeEach(() => {
    resetDriverIdentificationService();
  });

  it('resolves the driver key and writes active-driver state for a single message', async () => {
    const { processSingleMessage } = await import('../processing.js');
    const captured: Captured = { activeDriverWrites: [] };
    const fastify = makeFastify(captured, /* driverKeyResolves */ true);

    const ctx = makeContext();
    const { calculatorEvents, processingErrors } = await processSingleMessage(fastify, ctx);

    expect(processingErrors).toBe(0);

    // The driver key was resolved and attributed (DRIVER_CHANGED emitted).
    const driverChanged = calculatorEvents.find((e) => e.type === 'DRIVER_CHANGED');
    expect(driverChanged?.data).toMatchObject({ toDriverId: DRIVER_ID, driverKey: DRIVER_KEY });

    // Active-driver state was persisted for the vehicle (the BUG #6 gap).
    expect(captured.activeDriverWrites).toHaveLength(1);
    expect(captured.activeDriverWrites[0]).toMatchObject({
      vehicleId: VEHICLE_ID,
      state: { driverId: DRIVER_ID, driverKey: DRIVER_KEY },
    });
  });

  it('writes no active-driver state when the key does not resolve', async () => {
    const { processSingleMessage } = await import('../processing.js');
    const captured: Captured = { activeDriverWrites: [] };
    const fastify = makeFastify(captured, /* driverKeyResolves */ false);

    const ctx = makeContext();
    await processSingleMessage(fastify, ctx);

    expect(captured.activeDriverWrites).toHaveLength(0);
  });
});
