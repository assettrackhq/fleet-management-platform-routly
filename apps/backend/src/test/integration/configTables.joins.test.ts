/**
 * Configuration tables: join rows, and the cascade when a vehicle is deleted.
 */

import { describe, expect, it } from 'vitest';
import { config, configTablesFixture, headers } from './configTables.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Configuration tables', () => {
  configTablesFixture('test-config-tables-joins');

  it('keeps an event action’s targets as rows and takes a deleted vehicle out of it', async () => {
    const { app, prisma, truckId, vanId, groupId, zoneId, eventTypeId } = config;
    const created = await app.inject({
      method: 'POST',
      url: '/v1/event-actions',
      headers: headers(),
      payload: {
        name: 'Speeding',
        eventTypeId,
        vehicleIds: [truckId, vanId],
        groupIds: [groupId],
        geofenceIds: [zoneId],
      },
    });
    expect(created.statusCode).toBe(201);
    const action = created.json() as { id: string; vehicleIds: string[] };
    expect([...action.vehicleIds].sort()).toEqual([truckId, vanId].sort());
    expect(await prisma.eventActionVehicle.count({ where: { eventActionId: action.id } })).toBe(2);

    await prisma.vehicle.delete({ where: { id: vanId } });

    const listed = await app.inject({
      method: 'GET',
      url: '/v1/event-actions',
      headers: headers(),
    });
    const rule = (
      listed.json() as { data: Array<{ id: string; vehicleIds: string[]; groupIds: string[] }> }
    ).data.find((row) => row.id === action.id);
    expect(rule).toMatchObject({ vehicleIds: [truckId], groupIds: [groupId] });
  });

  it('replaces a geofence’s vehicles through its join rows, and drops a deleted vehicle', async () => {
    const { app, prisma, orgId, truckId, zoneId } = config;
    const patched = await app.inject({
      method: 'PATCH',
      url: `/v1/geofences/${zoneId}`,
      headers: headers(),
      payload: { vehicleIds: [truckId] },
    });
    expect(patched.statusCode).toBe(200);
    expect(
      (patched.json() as { vehicles: Array<{ id: string }> }).vehicles.map((v) => v.id)
    ).toEqual([truckId]);
    expect(await prisma.geofenceVehicle.count({ where: { geofenceId: zoneId } })).toBe(1);

    const spare = await prisma.vehicle.create({
      data: { name: 'Spare', plateNumber: 'CT-3', organizationId: orgId },
    });
    await app.inject({
      method: 'PATCH',
      url: `/v1/geofences/${zoneId}`,
      headers: headers(),
      payload: { vehicleIds: [spare.id] },
    });
    expect(
      (await prisma.geofenceVehicle.findMany({ where: { geofenceId: zoneId } })).map(
        (l) => l.vehicleId
      )
    ).toEqual([spare.id]);

    await prisma.vehicle.delete({ where: { id: spare.id } });
    expect(await prisma.geofenceVehicle.count({ where: { geofenceId: zoneId } })).toBe(0);
  });
});
