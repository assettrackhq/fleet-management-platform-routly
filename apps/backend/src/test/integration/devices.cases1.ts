import { sealSecret } from '../../lib/crypto/secretBox.js';
/**
 * /v1/devices and /v1/device-types (#109) against a real database: the type's
 * schema decides what a device may hold, secrets go in and never come out,
 * only admins write, and moving a device moves what Flespi ingest resolves.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import { expect, it } from 'vitest';
import {
  call,
  deviceId,
  IDENT,
  matchedVehicle,
  PIN,
  prisma,
  setDeviceId,
  setTypeId,
  typeId,
  vehicles,
} from './devices.fixture.js';
export function cases1() {
  it('lets only a SUPER_ADMIN add to the catalogue, and checks the schema', async () => {
    const type = {
      vendor: 'Integration',
      model: 'X1',
      protocol: 'teltonika',
      propertySchema: [
        { key: 'apn', label: 'APN', type: 'string', required: true },
        { key: 'period', label: 'Period', type: 'number', default: 30 },
        { key: 'smsPin', label: 'SMS PIN', type: 'secret' },
      ],
    };
    expect((await call('POST', '/v1/device-types', 'ADMIN', type)).statusCode).toBe(403);
    const bad = { ...type, propertySchema: [{ key: 'm', label: 'M', type: 'enum' }] };
    expect((await call('POST', '/v1/device-types', 'SUPER_ADMIN', bad)).statusCode).toBe(400);

    const res = await call('POST', '/v1/device-types', 'SUPER_ADMIN', type);
    expect(res.statusCode, res.body).toBe(201);
    setTypeId(res.json().id);
    expect((await call('POST', '/v1/device-types', 'SUPER_ADMIN', type)).statusCode).toBe(409);
    const list = await call('GET', '/v1/device-types', 'USER');
    expect(list.json().data.map((t: { id: string }) => t.id)).toContain(typeId);
  });

  it('creates a device with its type defaults and installs it', async () => {
    const payload = { deviceTypeId: typeId, ident: IDENT, phone: '+48 1', vehicleId: vehicles[0] };
    expect((await call('POST', '/v1/devices', 'MANAGER', payload)).statusCode).toBe(403);
    const res = await call('POST', '/v1/devices', 'ADMIN', payload);
    expect(res.statusCode, res.body).toBe(201);
    setDeviceId(res.json().id);
    expect(res.json()).toMatchObject({ properties: { period: 30 }, secrets: [] });

    const vehicle = await prisma.vehicle.findUniqueOrThrow({
      where: { id: vehicles[0] },
      include: { deviceAssignments: { where: { endedAt: null }, include: { device: true } } },
    });
    expect(vehicle.deviceAssignments[0]?.device).toMatchObject({ ident: IDENT, phone: '+48 1' });
    expect(await matchedVehicle()).toBe(true);
  });

  it('refuses a second device on an occupied vehicle', async () => {
    const res = await call('POST', '/v1/devices', 'ADMIN', { vehicleId: vehicles[0] });
    expect(res.statusCode, res.body).toBe(409);
    expect(
      await prisma.deviceAssignment.count({ where: { vehicleId: vehicles[0], endedAt: null } })
    ).toBe(1);
  });

  it('validates properties against the type, on the server', async () => {
    const res = await call('PATCH', `/v1/devices/${deviceId}`, 'ADMIN', {
      properties: { period: 'often', color: 'red' },
    });
    expect(res.statusCode).toBe(400);
    expect(res.body).toContain('properties.period');
    expect(res.body).toContain('properties.color');
    expect(res.body).toContain('properties.apn');
  });

  it('seals a secret and returns only that it is set, to an admin', async () => {
    const res = await call('PATCH', `/v1/devices/${deviceId}`, 'ADMIN', {
      properties: { apn: 'internet' },
      secrets: { smsPin: PIN },
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().properties).toEqual({ apn: 'internet', period: 30 });
    expect(res.json().secrets).toEqual([{ key: 'smsPin', updatedAt: expect.any(String) }]);

    for (const role of ['ADMIN', 'MANAGER', 'USER']) {
      const read = await call('GET', `/v1/devices/${deviceId}`, role);
      expect(read.statusCode).toBe(200);
      expect(read.body).not.toContain(PIN);
      if (role !== 'ADMIN') expect(read.json().secrets).toEqual([]);
    }
    expect((await call('GET', `/v1/devices/${deviceId}`, 'USER')).json().phone).toBeNull();
  });

  it('treats an unreadable legacy tracker password as missing on an admin device read', async () => {
    const ciphertext = sealSecret('legacy-tracker-pin', {
      purpose: 'tracker-password',
      owner: 'vehicle',
      id: vehicles[0]!,
    });
    await prisma.deviceSecret.upsert({
      where: { deviceId_key: { deviceId, key: 'password' } },
      create: {
        organizationId: (await prisma.device.findUniqueOrThrow({ where: { id: deviceId } }))
          .organizationId!,
        deviceId,
        key: 'password',
        ciphertext,
      },
      update: { ciphertext },
    });
    const res = await call('GET', `/v1/devices/${deviceId}`, 'ADMIN');
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().secrets.some((secret: { key: string }) => secret.key === 'password')).toBe(
      false
    );
    expect(res.body).not.toContain('legacy-tracker-pin');
    expect(res.body).not.toContain(ciphertext);
  });

  it('refuses edits from a manager', async () => {
    const res = await call('PATCH', `/v1/devices/${deviceId}`, 'MANAGER', {
      properties: { apn: 'other' },
    });
    expect(res.statusCode).toBe(403);
  });

  it('moves to another vehicle, and ingest follows it', async () => {
    const res = await call('PATCH', `/v1/devices/${deviceId}`, 'ADMIN', { vehicleId: vehicles[1] });
    expect(res.statusCode, res.body).toBe(200);
    const [left, entered] = await Promise.all(
      vehicles.map((id) =>
        prisma.vehicle.findUniqueOrThrow({
          where: { id },
          include: { deviceAssignments: { where: { endedAt: null }, include: { device: true } } },
        })
      )
    );
    expect(left?.deviceAssignments).toHaveLength(0);
    expect(entered?.deviceAssignments[0]?.device.ident).toBe(IDENT);
    expect(await matchedVehicle()).toBe(true);

    const clash = await call('POST', '/v1/devices', 'ADMIN', { ident: IDENT });
    expect(clash.statusCode).toBe(409);
  });

  it('starts a new type empty, dropping the old type’s values and secrets', async () => {
    const res = await call('PATCH', `/v1/devices/${deviceId}`, 'ADMIN', {
      deviceTypeId: '87c1f088-4ca0-5038-b1de-fe5c62c0da16',
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json()).toMatchObject({ properties: {}, secrets: [] });
  });

  it('shows a grant-restricted user only the devices in vehicles they can access', async () => {
    const granted = await call('POST', '/v1/devices', 'ADMIN', {
      ident: '359633100109700',
      vehicleId: vehicles[0],
    });
    expect(granted.statusCode, granted.body).toBe(201);
    const inStock = await call('POST', '/v1/devices', 'ADMIN', { ident: '359633100109800' });
    expect(inStock.statusCode, inStock.body).toBe(201);
    const ids = (url: string, role = 'USER') =>
      call('GET', url, role).then((r) => r.json().data.map((d: { id: string }) => d.id));

    expect(await ids('/v1/devices')).toEqual([granted.json().id]);
    expect(await ids(`/v1/devices?vehicleId=${vehicles[1]}`)).toEqual([]);
    expect(await ids('/v1/devices?inStock=true')).toEqual([]);
    expect(await ids('/v1/devices', 'MANAGER')).toEqual(
      expect.arrayContaining([deviceId, granted.json().id, inStock.json().id])
    );

    // Outside the grant reads exactly like a device that does not exist.
    for (const id of [deviceId, inStock.json().id, 'no-such-device']) {
      expect((await call('GET', `/v1/devices/${id}`, 'USER')).statusCode).toBe(404);
    }
    expect((await call('GET', `/v1/devices/${granted.json().id}`, 'USER')).statusCode).toBe(200);
  });
}
