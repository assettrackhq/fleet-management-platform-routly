import { expect, it, vi } from 'vitest';
import * as rbac from '../../lib/rbac/index.js';
import {
  app,
  config,
  headers,
  org,
  prisma,
  system,
  templateMember,
  user,
} from './reportTemplateFixture.js';

const url = (id: string) => `/v1/reports/templates/${id}`;
async function makeTemplate(createdById: string | null = user) {
  return prisma.reportTemplate.create({
    data: {
      name: 'Access control',
      organizationId: org,
      createdById,
      reportType: 'OBJECTS',
      rowGroupBy: 'VEHICLE',
      config,
      recipients: ['owner@example.com'],
      schedule: 'daily:06:00',
    },
  });
}

export function templateAccessCases() {
  it('denies another plain member mutations but allows the restricted owner and admins', async () => {
    const owner = await templateMember('USER', 'owner');
    const viewer = await templateMember('USER', 'viewer');
    const row = await makeTemplate(owner['x-test-user-id']);
    for (const method of ['PATCH', 'DELETE'] as const) {
      const denied = await app.inject({
        method,
        url: url(row.id),
        headers: viewer,
        ...(method === 'PATCH' ? { payload: { recipients: ['viewer@example.com'] } } : {}),
      });
      expect(denied.statusCode).toBe(403);
    }
    for (const caller of [viewer, owner, headers()]) {
      const response = await app.inject({
        method: 'GET',
        url: '/v1/reports/templates',
        headers: caller,
      });
      expect(response.statusCode).toBe(200);
      expect(response.json().data).toContainEqual(
        expect.objectContaining({
          id: row.id,
          canEdit: caller !== viewer,
          canChangeDelivery: caller !== viewer,
        })
      );
      expect(response.json().data).toContainEqual(
        expect.objectContaining({
          id: system,
          canEdit: false,
          canChangeDelivery: false,
        })
      );
    }
    for (const caller of [owner, headers()]) {
      const changed = await app.inject({
        method: 'PATCH',
        url: url(row.id),
        headers: caller,
        payload: { recipients: [`${caller === owner ? 'owner' : 'admin'}@example.com`] },
      });
      expect(changed.statusCode).toBe(200);
      expect(changed.json()).toMatchObject({ canEdit: true, canChangeDelivery: true });
      const disposable = await makeTemplate(owner['x-test-user-id']);
      expect(
        (await app.inject({ method: 'DELETE', url: url(disposable.id), headers: caller }))
          .statusCode
      ).toBe(204);
    }
    const orphan = await makeTemplate(null);
    expect(
      (
        await app.inject({
          method: 'PATCH',
          url: url(orphan.id),
          headers: owner,
          payload: { name: 'No owner' },
        })
      ).statusCode
    ).toBe(403);
    expect(
      (await app.inject({ method: 'DELETE', url: url(orphan.id), headers: headers() })).statusCode
    ).toBe(204);
  });

  it('lets a restricted manager rename but forbids changes to another owner’s delivery', async () => {
    const manager = await templateMember('MANAGER', 'manager');
    const row = await makeTemplate();
    const vehicle = await prisma.vehicle.findFirstOrThrow({ where: { organizationId: org } });
    const storedConfig = {
      ...config,
      vehicleIds: [vehicle.id],
      eventTypes: [],
      geofenceMode: 'inside',
    };
    await prisma.reportTemplate.update({ where: { id: row.id }, data: { config: storedConfig } });
    // MANAGER is currently unrestricted. Exercise the independent delivery guard
    // with a restricted scope without changing the shared role contract.
    const original = rbac.resolveVehicleScope;
    const scope = vi
      .spyOn(rbac, 'resolveVehicleScope')
      .mockImplementation((app, request) =>
        request.userId === manager['x-test-user-id']
          ? Promise.resolve({ kind: 'none' as const })
          : original(app, request)
      );
    try {
      const list = await app.inject({
        method: 'GET',
        url: '/v1/reports/templates',
        headers: manager,
      });
      expect(list.json().data).toContainEqual(
        expect.objectContaining({ id: row.id, canEdit: true, canChangeDelivery: false })
      );
      const renamed = await app.inject({
        method: 'PATCH',
        url: url(row.id),
        headers: manager,
        payload: {
          name: 'Renamed',
          config: storedConfig,
          schedule: row.schedule,
          recipients: row.recipients,
        },
      });
      expect(renamed.statusCode).toBe(200);
      expect(renamed.json()).toMatchObject({
        name: 'Renamed',
        canEdit: true,
        canChangeDelivery: false,
      });
      for (const payload of [
        { recipients: ['manager@example.com'] },
        { schedule: 'daily:09:00' },
      ]) {
        const denied = await app.inject({
          method: 'PATCH',
          url: url(row.id),
          headers: manager,
          payload,
        });
        expect(denied.statusCode).toBe(403);
        expect(denied.json().detail).toContain('unrestricted vehicle access');
      }
      expect(
        await prisma.reportTemplate.findUniqueOrThrow({ where: { id: row.id } })
      ).toMatchObject({
        name: 'Renamed',
        recipients: row.recipients,
        schedule: row.schedule,
      });
      expect(
        (await app.inject({ method: 'DELETE', url: url(row.id), headers: manager })).statusCode
      ).toBe(204);
    } finally {
      scope.mockRestore();
    }
  });
}
