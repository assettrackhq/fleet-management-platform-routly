/**
 * What the two telemetry stores promise each other (#493).
 *
 * Postgres runs here; set CLICKHOUSE_TEST_URL (e.g. http://localhost:8123, with
 * the schema from `pnpm ch:migrate`) and the same cases run against ClickHouse
 * too. The suite is the contract: a behaviour one driver has and the other
 * lacks fails here, not in a customer's fleet view.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { NormalizedMessage } from '../../types/index.js';
import { at, type Driver, drivers, ident, point } from './support/telemetryDrivers.js';

process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

let all: Driver[] = [];

describeIntegration('telemetry store contract', () => {
  beforeAll(async () => {
    all = await drivers();
  });

  afterAll(async () => {
    for (const driver of all) await driver.close();
  });

  it('answers the newest position, with every field, whatever order points arrived in', async () => {
    for (const { name, telemetry } of all) {
      const id = ident(`latest-${name}`);
      const named = (minutesAgo: number, over: Partial<NormalizedMessage> = {}) => ({
        ...point('x', minutesAgo, over),
        ident: id,
      });
      // The newest point arrives first; the older one, flushed later, must not win.
      await telemetry.insertBatch([named(1, { lat: 60, altitude: 77, externalVoltage: 12.5 })]);
      await telemetry.insertBatch([named(30, { lat: 50, altitude: 5 })]);

      const latest = (await telemetry.getLatestPositionsByIdentBulk([id])).get(id);

      expect(latest?.lat, name).toBe(60);
      expect(latest?.altitude, name).toBe(77);
      expect(latest?.satellites, name).toBe(9);
      expect(latest?.hdop, name).toBeCloseTo(1.1);
      expect(latest?.gsm_signal, name).toBe(20);
      expect(latest?.battery_voltage, name).toBeCloseTo(4);
      expect(latest?.external_voltage, name).toBeCloseTo(12.5);
      expect(latest?.fuel_level, name).toBe(50);
    }
  });

  it('adds no rows when a batch is retried', async () => {
    for (const { name, telemetry } of all) {
      const id = ident(`retry-${name}`);
      const batch = [3, 2, 1].map((m) => ({ ...point('x', m), ident: id }));

      await telemetry.insertBatch(batch);
      await telemetry.insertBatch(batch);

      const rows = await telemetry.getRange(id, at(10), at(0));
      expect(rows, name).toHaveLength(3);
    }
  });

  it('narrows device activity to the idents asked for, in the store', async () => {
    for (const { name, telemetry } of all) {
      const a = ident(`act-a-${name}`);
      const b = ident(`act-b-${name}`);
      await telemetry.insertBatch([
        { ...point('x', 5), ident: a },
        { ...point('x', 4), ident: a },
        { ...point('x', 3), ident: b },
      ]);

      const only = await telemetry.getDeviceActivity(1, { idents: [a] });
      expect(
        only.map((row) => row.ident),
        name
      ).toEqual([a]);
      expect(only[0].messages, name).toBe(2);

      const rest = (await telemetry.getDeviceActivity(1, { excluding: [a] })).map((r) => r.ident);
      expect(rest, name).toContain(b);
      expect(rest, name).not.toContain(a);

      expect(await telemetry.getDeviceActivity(1, { idents: [] }), name).toEqual([]);
    }
  });

  it('keeps a measurement the tracker did not send unknown on ClickHouse', async () => {
    const clickhouse = all.find((driver) => driver.name === 'clickhouse');
    if (!clickhouse) return;
    const id = ident('unknown');
    await clickhouse.telemetry.insertBatch([
      {
        ...point('x', 1, { fuelLevel: null, altitude: null, externalVoltage: null } as never),
        ident: id,
      },
    ]);

    const latest = (await clickhouse.telemetry.getLatestPositionsByIdentBulk([id])).get(id);

    expect(latest?.fuel_level).toBeNull();
    expect(latest?.altitude).toBeNull();
    expect(latest?.external_voltage).toBeNull();
  });
});
