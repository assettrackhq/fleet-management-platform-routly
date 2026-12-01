import type { TelemetryRow, TelemetryStore } from 'fleet-telematics-engine';
import { describe, expect, it, vi } from 'vitest';
import { createInMemoryRedisMock } from '../redis/inMemoryRedis.js';
import { withLatestInRedis } from '../telemetry/latestInRedis.js';

/**
 * The live map, the vehicle list and the monitors ask for every vehicle's
 * latest position on a timer, and each ask was a query over the telemetry
 * store. Ingest leaves the newest point in Redis and readers take it from
 * there, falling back to the store for a device Redis has not seen.
 */

const log = { warn: vi.fn() } as never;
const at = (minute: number) => new Date(Date.UTC(2026, 9, 22, 8, minute));

function message(ident: string, minute: number, speed = 40) {
  return {
    ident,
    timestamp: at(minute),
    lat: 59.3,
    lon: 18,
    altitude: null,
    speed,
    course: 90,
    satellites: 9,
    hdop: 1,
    positionValid: true,
    ignition: true,
    movement: null,
    gsmSignal: null,
    batteryVoltage: null,
    externalVoltage: null,
    fuelLevel: 50,
    mileage: null,
    rawData: {},
  } as never;
}

function storeWith(rows: TelemetryRow[] = []) {
  const bulk = vi.fn(async (idents: string[]) => {
    return new Map(rows.filter((r) => idents.includes(r.ident)).map((r) => [r.ident, r]));
  });
  const store = {
    insertBatch: vi.fn(async () => undefined),
    getLatestPositionsByIdentBulk: bulk,
    getLatestPositionByIdent: vi.fn(),
  } as unknown as TelemetryStore;
  return { store, bulk };
}

describe('latest positions in Redis', () => {
  it('answers from Redis after ingest, with no read of the store', async () => {
    const { store, bulk } = storeWith();
    const wrapped = withLatestInRedis(store, createInMemoryRedisMock(), log);

    await wrapped.insertBatch([
      message('a', 1),
      message('a', 3, 77),
      message('a', 2),
      message('b', 1),
    ]);
    const latest = await wrapped.getLatestPositionsByIdentBulk(['a', 'b']);

    expect(latest.get('a')).toMatchObject({ speed: 77, timestamp: at(3).toISOString() });
    expect(latest.get('b')?.ident).toBe('b');
    expect(bulk).not.toHaveBeenCalled();
  });

  it('keeps the newer point when an older batch is redelivered', async () => {
    const { store } = storeWith();
    const wrapped = withLatestInRedis(store, createInMemoryRedisMock(), log);

    await wrapped.insertBatch([message('a', 5, 60)]);
    await wrapped.insertBatch([message('a', 2, 10)]);

    expect((await wrapped.getLatestPositionByIdent('a'))?.speed).toBe(60);
  });

  it('reads the store for a device Redis has not seen, and keeps the answer', async () => {
    const row = { ident: 'c', timestamp: at(9).toISOString(), speed: 5 } as TelemetryRow;
    const { store, bulk } = storeWith([row]);
    const wrapped = withLatestInRedis(store, createInMemoryRedisMock(), log);

    expect((await wrapped.getLatestPositionsByIdentBulk(['c'])).get('c')).toEqual(row);
    await wrapped.getLatestPositionsByIdentBulk(['c']);

    expect(bulk).toHaveBeenCalledTimes(1);
  });

  it('falls back to the store when Redis fails', async () => {
    const row = { ident: 'd', timestamp: at(1).toISOString(), speed: 1 } as TelemetryRow;
    const { store } = storeWith([row]);
    const redis = createInMemoryRedisMock();
    redis.mget = vi.fn(async () => {
      throw new Error('down');
    }) as never;
    const wrapped = withLatestInRedis(store, redis, log);

    expect((await wrapped.getLatestPositionByIdent('d'))?.ident).toBe('d');
  });
});
