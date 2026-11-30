import type { FastifyInstance } from 'fastify';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { MessageContext } from '../../calculators/index.js';

const resolveBatch = vi.fn();
const applyAll = vi.fn(async () => undefined);

vi.mock('../../drivers/DriverIdentificationService.js', () => ({
  getDriverIdentificationService: () => ({ resolveBatch }),
}));

vi.mock('../../drivers/DriverAssignmentService.js', () => ({
  DriverAssignmentService: class {
    applyAll = applyAll;
  },
}));

const { resolveDriverKeys } = await import('../processing.drivers.js');

/**
 * The fob coming off the reader.
 *
 * A driver key that resolves to nobody ends the shift. The interval history
 * records that correctly; the live per-vehicle state that trip attribution
 * reads is written with a seven-day TTL and used to be left behind, so the
 * vehicle went on naming a driver who had gone home and credited them with
 * everything it did for the rest of the week.
 */

const ORG = 'org-1';

function context(vehicleId: string, driverKey: string, at: string): MessageContext {
  return {
    organizationId: ORG,
    vehicleId,
    message: { driverKey, timestamp: new Date(at) },
  } as unknown as MessageContext;
}

function fastifyWith(clear: ReturnType<typeof vi.fn>, set: ReturnType<typeof vi.fn>) {
  return {
    prisma: {},
    log: { warn: vi.fn() },
    stateManager: { clearActiveDrivers: clear, setActiveDriversBatch: set },
  } as unknown as FastifyInstance;
}

describe('resolveDriverKeys', () => {
  beforeEach(() => {
    resolveBatch.mockReset();
    applyAll.mockReset();
  });

  it('forgets the active driver when the key stops resolving', async () => {
    resolveBatch.mockResolvedValue(new Map());
    const clear = vi.fn(async () => undefined);

    const active = await resolveDriverKeys(fastifyWith(clear, vi.fn()), [
      context('truck', 'FOB-GONE', '2026-08-26T10:00:00Z'),
    ]);

    expect(clear).toHaveBeenCalledWith(['truck']);
    expect(active.size).toBe(0);
  });

  it('leaves a vehicle whose key still resolves alone', async () => {
    resolveBatch.mockResolvedValue(new Map([[`${ORG}:FOB-A`, 'driver-a']]));
    const clear = vi.fn(async () => undefined);

    const active = await resolveDriverKeys(fastifyWith(clear, vi.fn()), [
      context('truck', 'FOB-A', '2026-08-26T10:00:00Z'),
    ]);

    expect(clear).not.toHaveBeenCalled();
    expect(active.get('truck')?.driverId).toBe('driver-a');
  });

  it('clears only the vehicle that lost its driver', async () => {
    resolveBatch.mockResolvedValue(new Map([[`${ORG}:FOB-A`, 'driver-a']]));
    const clear = vi.fn(async () => undefined);

    await resolveDriverKeys(fastifyWith(clear, vi.fn()), [
      context('truck', 'FOB-A', '2026-08-26T10:00:00Z'),
      context('van', 'FOB-GONE', '2026-08-26T10:00:00Z'),
    ]);

    expect(clear).toHaveBeenCalledWith(['van']);
  });

  it('records the batch of telemetry even when clearing fails', async () => {
    // Best-effort, like the interval write below it: a Redis blip must not
    // reject a batch of positions.
    resolveBatch.mockResolvedValue(new Map());
    const clear = vi.fn(async () => {
      throw new Error('redis is down');
    });

    await expect(
      resolveDriverKeys(fastifyWith(clear, vi.fn()), [
        context('truck', 'FOB-GONE', '2026-08-26T10:00:00Z'),
      ])
    ).resolves.toBeInstanceOf(Map);
    expect(applyAll).toHaveBeenCalled();
  });
});
