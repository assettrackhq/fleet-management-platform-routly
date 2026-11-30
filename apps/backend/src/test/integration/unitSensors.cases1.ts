/**
 * A unit's sensor list (#110) against a real database and the real webhook:
 * a read shows the shared mapping as a list without storing it, the first
 * edit gives the unit its own list with the same values, and edits reach the
 * next message while the shared mapping keeps reaching units nobody edited.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import { expect, it } from 'vitest';
import {
  app,
  call,
  ingest,
  orgId,
  PARAMS,
  prisma,
  T0,
  untouchedId,
  vehicleId,
} from './unitSensors.fixture.js';
export function cases1() {
  it('reads persisted sensors without changing the stored list', async () => {
    const before = await ingest(0, PARAMS);
    expect(before).toMatchObject({ speed: 42, fuel_level: 250, ignition: 1 });

    await call('GET', `/v1/vehicles/${vehicleId}/sensors`);
    const list = await call('GET', `/v1/vehicles/${vehicleId}/sensors`);
    expect(list.statusCode, list.body).toBe(200);
    expect(await prisma.sensor.count({ where: { vehicleId } })).toBe(5);
    const sensors = list.json().data as Array<Record<string, unknown>>;
    expect(list.json()).toMatchObject({ fromSensors: true, source: 'unit' });
    expect(sensors.every((s) => !String(s.id).startsWith('mapping:'))).toBe(true);
    expect(sensors.map((s) => s.type).sort()).toEqual(
      ['digital_input', 'external_voltage', 'fuel_level', 'ignition', 'speed'].sort()
    );
    const fuel = sensors.find((s) => s.type === 'fuel_level');
    expect(fuel).toMatchObject({
      channel: 'fuelLevel',
      calculationTable: [
        { x: 0, y: 0 },
        { x: 1000, y: 100 },
        { x: 4000, y: 400 },
      ],
    });

    const after = await ingest(10, PARAMS);
    expect(after).toEqual(before);
  });

  it('applies an edit to the next message from persisted sensor rows', async () => {
    const list = (await call('GET', `/v1/vehicles/${vehicleId}/sensors`)).json().data;
    const fuel = list.find((s: { type: string }) => s.type === 'fuel_level');
    const res = await call('PATCH', `/v1/vehicles/${vehicleId}/sensors/${fuel.id}`, 'MANAGER', {
      calculationTable: [
        { x: 0, y: 0 },
        { x: 5000, y: 250 },
      ],
    });
    expect(res.statusCode, res.body).toBe(200);
    expect((await call('GET', `/v1/vehicles/${vehicleId}/sensors`)).json().source).toBe('unit');
    expect(await prisma.sensor.count({ where: { vehicleId: untouchedId } })).toBe(0);
    expect((await ingest(20, PARAMS)).fuel_level).toBe(125);

    const saved = await prisma.sensor.findFirstOrThrow({
      where: { vehicleId, type: 'fuel_level' },
    });
    expect(saved.calculationTable).toEqual([
      { x: 0, y: 0 },
      { x: 5000, y: 250 },
    ]);
  });

  it('previews a draft through validate-sensors without saving it', async () => {
    const res = await call('POST', `/v1/vehicles/${vehicleId}/validate-sensors`, 'MANAGER', {
      sensor: { type: 'rpm', name: 'rpm', parameter: 'can.engine.rpm', config: { scale: 0.5 } },
      message: { timestamp: T0, 'can.engine.rpm': 3000 },
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toMatchObject({ valid: true, readings: [{ value: 1500 }] });

    const bad = await call('POST', `/v1/vehicles/${vehicleId}/validate-sensors`, 'MANAGER', {
      sensor: { type: 'analog', name: 'f', parameter: '$a +', config: { mode: 'virtual' } },
    });
    expect(bad.json().valid).toBe(false);
  });

  it('a shared mapping change reaches the unit nobody edited, not the edited one', async () => {
    await prisma.sensorMapping.updateMany({
      where: { organizationId: orgId },
      data: { definitions: { doorFront: { type: 'digital', sources: ['din'], bit: 3 } } },
    });
    await app.cache.delete('sensor-definitions:v2');
    const bitOf = async (id: string) => {
      const list = (await call('GET', `/v1/vehicles/${id}/sensors`)).json().data;
      return list.find((s: { name: string }) => s.name === 'doorFront')?.config.bit;
    };
    expect(await bitOf(untouchedId)).toBe(3);
    expect(await bitOf(vehicleId)).toBe(2);
  });

  it('adds and removes a sensor, refusing a duplicate name and a USER', async () => {
    const body = { type: 'rpm', name: 'engineRpm', parameter: 'can.engine.rpm', unit: 'rpm' };
    expect((await call('POST', `/v1/vehicles/${vehicleId}/sensors`, 'USER', body)).statusCode).toBe(
      403
    );
    const created = await call('POST', `/v1/vehicles/${vehicleId}/sensors`, 'MANAGER', body);
    expect(created.statusCode, created.body).toBe(201);
    expect(created.json()).toMatchObject({ index: 1, channel: null });
    const again = await call('POST', `/v1/vehicles/${vehicleId}/sensors`, 'MANAGER', {
      ...body,
      type: 'analog',
    });
    expect(again.statusCode).toBe(409);

    const removed = await call('DELETE', `/v1/vehicles/${vehicleId}/sensors/${created.json().id}`);
    expect(removed.statusCode).toBe(204);
  });
}
