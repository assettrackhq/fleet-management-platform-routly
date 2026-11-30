import type { FastifyInstance } from 'fastify';
import type { TelemetryRow } from 'fleet-telematics-store';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { IntervalBackfill } from '../backfill.js';
import { BUILTIN_CALCULATORS } from '../builtins.js';
import { FROM, ROWS, TO, VEHICLE } from './backfill.fixtures.js';

const { processMock, getProfileMock } = vi.hoisted(() => ({
  processMock: vi.fn(),
  getProfileMock: vi.fn(),
}));

vi.mock('../IntervalEngine.js', () => ({
  IntervalEngine: class {
    process = processMock;
  },
}));

vi.mock('../../../analysis-config/AnalysisProfileService.js', () => ({
  AnalysisProfileService: class {
    getProfile = getProfileMock;
  },
}));

function setup(rows: TelemetryRow[]) {
  const findUnique = vi.fn(async () => VEHICLE as never);
  const deleteMany = vi.fn(async () => ({ count: 1 }) as never);
  const getRange = vi.fn(async () => rows);
  const setStatesBatch = vi.fn(async (..._args: unknown[]): Promise<void> => {});
  const fastify = {
    prisma: {
      vehicle: { findUnique },
      activity: { deleteMany },
      deviceAssignment: {
        findMany: async () => [
          {
            vehicleId: 'veh_1',
            beganAt: new Date(0),
            endedAt: null,
            device: { ident: 'dev-1' },
          },
        ],
      },
    },
    telemetry: { getRange },
    stateManager: { setStatesBatch },
    log: { info() {}, warn() {}, error() {}, debug() {} },
  } as unknown as FastifyInstance;
  return { fastify, findUnique, deleteMany, getRange, setStatesBatch };
}

beforeEach(() => {
  vi.clearAllMocks();
  getProfileMock.mockResolvedValue({ config: {} });
  processMock.mockResolvedValue({ intervalsWritten: 2, transitions: [] });
});

describe('IntervalBackfill', () => {
  it('replays the range through the engine and reports what it replaced', async () => {
    const { fastify, deleteMany, getRange } = setup(ROWS);

    const result = await new IntervalBackfill(fastify).run({
      vehicleId: 'veh_1',
      from: FROM,
      to: TO,
    });

    expect(result).toEqual({ messagesReplayed: 2, intervalsWritten: 2, intervalsReplaced: 1 });
    expect(getRange).toHaveBeenCalledWith('dev-1', FROM, TO);
    // Overlap, not containment — and only what the engine wrote.
    expect(deleteMany).toHaveBeenCalledWith({
      where: {
        vehicleId: 'veh_1',
        begin: { lte: TO },
        OR: [{ end: null }, { end: { gte: FROM } }],
        eventId: null,
      },
    });

    expect(processMock).toHaveBeenCalledTimes(1);
    const batch = processMock.mock.calls[0][0] as Array<{
      vehicleId: string;
      organizationId: string;
      messages: Array<{ timestamp: Date; speed: number }>;
    }>;
    expect(batch).toHaveLength(1);
    expect(batch[0].vehicleId).toBe('veh_1');
    expect(batch[0].organizationId).toBe('org_1');
    expect(batch[0].messages.map((m) => m.timestamp.toISOString())).toEqual([
      '2026-08-26T10:00:00.000Z',
      '2026-08-26T10:30:00.000Z',
    ]);
  });

  it('clears every builtin calculator state, plus resolved custom slugs', async () => {
    getProfileMock.mockResolvedValue({ config: { 'my-speeding': {} } });
    const { fastify, setStatesBatch } = setup(ROWS);

    await new IntervalBackfill(fastify).run({ vehicleId: 'veh_1', from: FROM, to: TO });

    expect(setStatesBatch).toHaveBeenCalledTimes(1);
    const writes = setStatesBatch.mock.calls[0][0] as Array<{ calculatorName: string }>;
    const keys = writes.map((w) => w.calculatorName);
    for (const slug of Object.keys(BUILTIN_CALCULATORS)) {
      expect(keys).toContain(`interval:${slug}`);
    }
    // A slug removed from the configuration still has state in Redis; leaving
    // it would let a deleted calculator close one last interval after replay.
    expect(keys).toContain('interval:my-speeding');
  });

  it('replays identically when the same range runs twice', async () => {
    const { fastify } = setup(ROWS);
    const backfill = new IntervalBackfill(fastify);

    await backfill.run({ vehicleId: 'veh_1', from: FROM, to: TO });
    await backfill.run({ vehicleId: 'veh_1', from: FROM, to: TO });

    expect(processMock).toHaveBeenCalledTimes(2);
    expect(processMock.mock.calls[1]).toEqual(processMock.mock.calls[0]);
  });

  it('refuses a range wider than telemetry retention instead of replaying nothing', async () => {
    const { fastify, deleteMany, setStatesBatch } = setup(ROWS);

    await expect(
      new IntervalBackfill(fastify).run({
        vehicleId: 'veh_1',
        from: FROM,
        to: new Date(FROM.getTime() + 8 * 86_400_000),
      })
    ).rejects.toThrow(/kept for 7 days/);

    expect(deleteMany).not.toHaveBeenCalled();
    expect(setStatesBatch).not.toHaveBeenCalled();
    expect(processMock).not.toHaveBeenCalled();
  });

  it('refuses a range that ends before it begins', async () => {
    const { fastify, deleteMany } = setup(ROWS);

    await expect(
      new IntervalBackfill(fastify).run({ vehicleId: 'veh_1', from: TO, to: FROM })
    ).rejects.toThrow(/ends before it begins/);

    expect(deleteMany).not.toHaveBeenCalled();
  });

  it('returns zeros without deleting when storage has nothing for the range', async () => {
    const { fastify, deleteMany, setStatesBatch } = setup([]);

    const result = await new IntervalBackfill(fastify).run({
      vehicleId: 'veh_1',
      from: FROM,
      to: TO,
    });

    expect(result).toEqual({ messagesReplayed: 0, intervalsWritten: 0, intervalsReplaced: 0 });
    expect(deleteMany).not.toHaveBeenCalled();
    expect(setStatesBatch).not.toHaveBeenCalled();
    expect(processMock).not.toHaveBeenCalled();
  });

  it('throws when the vehicle has no device to replay', async () => {
    const { fastify, deleteMany } = setup(ROWS);
    const prisma = fastify.prisma as unknown as {
      vehicle: { findUnique: ReturnType<typeof vi.fn> };
    };
    prisma.vehicle.findUnique.mockResolvedValueOnce(null);

    await expect(
      new IntervalBackfill(fastify).run({ vehicleId: 'veh_1', from: FROM, to: TO })
    ).rejects.toThrow(/no device/);

    expect(deleteMany).not.toHaveBeenCalled();
  });
});
