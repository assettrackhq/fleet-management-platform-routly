import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { vehicles } from '../data';
import { server } from '../node.js';
import { resetRecordChanges } from './changes';

/** The demo's unit saves, through HTTP: kept, read back, and on the timeline. */
async function call(method: string, path: string, body?: unknown) {
  const response = await fetch(`http://demo.test/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, text, json: text ? JSON.parse(text) : null };
}

beforeAll(() => server.listen());
afterAll(() => server.close());
beforeEach(() => resetRecordChanges());

describe('demo unit properties', () => {
  it('carries a profile on every unit, and none of a fuel on a trailer', async () => {
    const trailer = vehicles.find((v) => v.assetClass === 'UNPOWERED');
    expect(trailer).toMatchObject({ vehicleType: 'TRAILER', fuelType: null });
    const sensors = await call('GET', `/v1/vehicles/${trailer?.id}/sensors`);
    expect(sensors.json.data.map((sensor: { type: string }) => sensor.type)).not.toContain(
      'fuel_level'
    );
    expect(vehicles.every((v) => v.vehicleType && v.simPhone)).toBe(true);
  });

  it('keeps a section save and shows it as a change on the timeline', async () => {
    const unit = vehicles[0];
    const saved = await call('PATCH', `/v1/vehicles/${unit.id}`, { notes: 'New tyres' });
    expect(saved.status).toBe(200);

    const detail = await call('GET', `/v1/vehicles/${unit.id}`);
    expect(detail.json.notes).toBe('New tyres');

    const timeline = await call('GET', `/v1/records/vehicle/${unit.id}/timeline`);
    const change = timeline.json.data.find((item: { kind: string }) => item.kind === 'change');
    expect(change.changes.notes).toEqual({ from: null, to: 'New tyres' });
  });

  it('keeps a device secret as set, never shown, and checks properties against the type', async () => {
    const unit = vehicles[1];
    const [device] = (await call('GET', `/v1/devices?vehicleId=${unit.id}`)).json.data;
    expect(device.deviceType.propertySchema.length).toBeGreaterThan(0);

    const saved = await call('PATCH', `/v1/devices/${device.id}`, {
      secrets: { password: 'demo-9911' },
    });
    expect(saved.json.secrets).toEqual([{ key: 'password', updatedAt: expect.any(String) }]);
    expect((await call('GET', `/v1/devices?vehicleId=${unit.id}`)).text).not.toContain('demo-9911');
    expect((await call('GET', `/v1/vehicles/${unit.id}`)).text).not.toContain('demo-9911');

    const refused = await call('PATCH', `/v1/devices/${device.id}`, { properties: { apn: null } });
    expect(refused.status).toBe(400);
  });

  it('requires custom fields before creating a unit the list then carries', async () => {
    const missing = await call('POST', '/v1/vehicles', { name: 'Demo new', plateNumber: 'NEW 1' });
    expect(missing.status).toBe(400);
    const created = await call('POST', '/v1/vehicles', {
      name: 'Demo new',
      plateNumber: 'NEW 1',
      customFields: { cost_centre: 'North' },
    });
    expect(created.status).toBe(201);
    const list = await call('GET', '/v1/vehicles?limit=100&search=demo%20new');
    expect(list.json.data.map((v: { id: string }) => v.id)).toContain(created.json.id);
  });

  it('returns deterministic identity warnings on device creates and updates', async () => {
    const created = await call('POST', '/v1/devices', { ident: '490154203237518' });
    expect(created.status).toBe(201);
    expect(created.json.warnings).toEqual([{ code: 'IDENT_SILENT' }]);
    const saved = await call('PATCH', `/v1/devices/${created.json.id}`, {
      ident: '490154203237519',
    });
    expect(saved.status).toBe(200);
    expect(saved.json.warnings).toEqual([{ code: 'IDENT_FORMAT' }]);
    expect(saved.json.ident).toBe('490154203237519');
  });
});
