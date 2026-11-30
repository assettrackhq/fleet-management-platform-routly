import type { FastifyInstance } from 'fastify';
import { describe, expect, it, vi } from 'vitest';
import { assembleActiveStates } from '../../../services/fleetStream/activeStates/index.js';
import {
  assembleLiveRows,
  type LiveVehicleRecord,
} from '../../../services/fleetStream/liveRows.js';
import { resolveStatusSince } from '../../../services/fleetStream/statusSince.js';

/**
 * System states (moving, idling, parked, offline) carry when they began, the
 * same answer the vehicle page gives, on every row of `/v1/fleet/live` — and
 * so of the fleet stream, which builds its rows through `assembleLiveRows`.
 */

vi.mock('../../../services/places/PlaceNameService.js', () => ({
  PlaceNameService: class {
    resolveMany = async (_org: string, points: unknown[]) => points.map(() => null);
  },
}));
vi.mock('../../../services/drivers/currentDrivers.js', () => ({
  getCurrentDrivers: async () => new Map(),
}));
vi.mock('../../../services/fleetStream/latestEvents.js', () => ({
  getLatestEventByVehicle: async () => new Map(),
}));

const at = (iso: string) => new Date(iso);

describe('resolveStatusSince', () => {
  const open = [
    { type: 'trip', begin: at('2026-10-13T08:00:00Z') },
    { type: 'idle', begin: at('2026-10-13T08:30:00Z') },
    { type: 'parking', begin: at('2026-10-13T07:00:00Z') },
  ];

  it('dates moving, idle and parked from their own open interval', () => {
    expect(resolveStatusSince('moving', null, { open })).toBe('2026-10-13T08:00:00.000Z');
    expect(resolveStatusSince('idle', null, { open })).toBe('2026-10-13T08:30:00.000Z');
    expect(resolveStatusSince('parked', null, { open })).toBe('2026-10-13T07:00:00.000Z');
  });

  it('falls back to the last closed trip or idle end for parked only', () => {
    const lastClosedEnd = at('2026-10-13T06:00:00Z');
    expect(resolveStatusSince('parked', null, { open: [], lastClosedEnd })).toBe(
      '2026-10-13T06:00:00.000Z'
    );
    expect(resolveStatusSince('moving', null, { open: [], lastClosedEnd })).toBeNull();
  });

  it('dates offline from the last message', () => {
    expect(resolveStatusSince('offline', '2026-10-13T05:00:00.000Z', { open })).toBe(
      '2026-10-13T05:00:00.000Z'
    );
  });
});

describe('assembleActiveStates', () => {
  it('puts statusSince on the system state', () => {
    const states = assembleActiveStates({
      status: 'idle',
      statusSince: '2026-10-13T08:30:00.000Z',
      openStates: [],
      displays: new Map(),
    });
    expect(states.find((state) => state.slug === 'idling')?.since).toBe('2026-10-13T08:30:00.000Z');
  });
});

describe('assembleLiveRows', () => {
  const vehicle = (id: string): LiveVehicleRecord => ({
    id,
    name: id,
    plateNumber: id,
    deviceAssignments: [{ device: { ident: id } }],
    assetClass: 'POWERED',

    speedLimit: 90,
    fuelTankVolume: null,
    group: null,
    driverAssignments: [],
  });

  it('carries since on every system state, one query per source', async () => {
    const now = new Date().toISOString();
    const positions = new Map([
      ['moving', { lat: 41.7, lon: 44.8, timestamp: now, speed: 60, ignition: 1 }],
      ['parked', { lat: 41.7, lon: 44.8, timestamp: now, speed: 0, ignition: 0 }],
    ]);
    const tripBegin = at('2026-10-13T08:00:00Z');
    const closedEnd = at('2026-10-13T06:00:00Z');
    const findMany = vi.fn(async () => [{ vehicleId: 'moving', type: 'trip', begin: tripBegin }]);
    const groupBy = vi.fn(async () => [{ vehicleId: 'parked', _max: { end: closedEnd } }]);
    const fastify = {
      telemetry: { getLatestPositionsByIdentBulk: async () => positions },
      prisma: { activity: { findMany, groupBy } },
      cache: { getOrSet: async () => [] },
    } as unknown as FastifyInstance;

    const { rows } = await assembleLiveRows(
      fastify,
      'org',
      [vehicle('moving'), vehicle('parked'), vehicle('silent')],
      { offlineThresholdMs: 60 * 60_000, displays: new Map() }
    );

    const since = rows.map((row) => [row.status, row.primaryState?.since]);
    expect(since).toEqual([
      ['moving', tripBegin.toISOString()],
      ['parked', closedEnd.toISOString()],
      ['offline', null],
    ]);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(groupBy).toHaveBeenCalledTimes(1);
    expect(groupBy.mock.calls[0]).toMatchObject([{ where: { vehicleId: { in: ['parked'] } } }]);
  });
});
