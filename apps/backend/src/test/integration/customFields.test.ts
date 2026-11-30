import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { setupCustomFields } from './customFields/index.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
const integration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;
let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let otherOrgId: string;
let userId: string;
const headers = (role = 'MANAGER') => ({
  'x-test-org-id': orgId,
  'x-test-user-id': userId,
  'x-test-role': role,
});
integration('Tenant vehicle custom fields', () => {
  beforeAll(async () => {
    ({ app, prisma, orgId, otherOrgId, userId } = await setupCustomFields());
  });
  afterAll(async () => {
    if (!prisma) return;
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: { in: [orgId, otherOrgId] } } });
    await app.close();
  });
  it('guards definition writes, isolates tenants and preserves vehicle values through lifecycle changes', async () => {
    const definition = {
      key: 'cost_centre',
      label: 'Cost centre',
      type: 'SELECT',
      options: ['North', 'South'],
    };
    const forbidden = await app.inject({
      method: 'POST',
      url: '/v1/custom-fields?entity=VEHICLE',
      headers: headers('USER'),
      payload: definition,
    });
    expect(forbidden.statusCode, forbidden.body).toBe(403);
    const createdVehicle = await app.inject({
      method: 'POST',
      url: '/v1/vehicles',
      headers: headers(),
      payload: { name: 'Truck', plateNumber: 'CF217' },
    });
    expect(createdVehicle.statusCode, createdVehicle.body).toBe(201);
    const vehicleId = createdVehicle.json().id;
    const created = await app.inject({
      method: 'POST',
      url: '/v1/custom-fields?entity=VEHICLE',
      headers: headers(),
      payload: definition,
    });
    expect(created.statusCode, created.body).toBe(201);
    const id = created.json().id;
    const read = await app.inject({
      method: 'GET',
      url: '/v1/custom-fields?entity=VEHICLE',
      headers: headers('USER'),
    });
    expect(read.statusCode, read.body).toBe(200);
    expect(read.json().data).toEqual(
      expect.arrayContaining([expect.objectContaining({ id, ...definition })])
    );
    const foreign = await prisma.customFieldDefinition.create({
      data: {
        organizationId: otherOrgId,
        entity: 'VEHICLE',
        key: 'private',
        label: 'Private',
        type: 'TEXT',
      },
    });
    for (const method of ['PATCH', 'DELETE'] as const) {
      const response = await app.inject({
        method,
        url: `/v1/custom-fields/${foreign.id}`,
        headers: headers(),
        ...(method === 'PATCH' ? { payload: { label: 'Hidden' } } : {}),
      });
      expect(response.statusCode, response.body).toBe(404);
    }
    for (const method of ['PATCH', 'DELETE'] as const) {
      const response = await app.inject({
        method,
        url: `/v1/custom-fields/${id}`,
        headers: headers('USER'),
        ...(method === 'PATCH' ? { payload: { label: 'Changed' } } : {}),
      });
      expect(response.statusCode, response.body).toBe(403);
    }
    const required = await app.inject({
      method: 'PATCH',
      url: `/v1/custom-fields/${id}`,
      headers: headers(),
      payload: { required: true, label: 'Department', position: 2 },
    });
    expect(required.statusCode, required.body).toBe(200);
    const renamed = await app.inject({
      method: 'PATCH',
      url: `/v1/custom-fields/${id}`,
      headers: headers(),
      payload: { label: 'Cost department' },
    });
    expect(renamed.json()).toMatchObject({
      required: true,
      options: ['North', 'South'],
      position: 2,
    });
    for (const payload of [{ key: 'changed' }, { type: 'TEXT' }]) {
      const response = await app.inject({
        method: 'PATCH',
        url: `/v1/custom-fields/${id}`,
        headers: headers(),
        payload,
      });
      expect(response.statusCode, response.body).toBe(400);
    }
    const untouched = await app.inject({
      method: 'PATCH',
      url: `/v1/vehicles/${vehicleId}`,
      headers: headers(),
      payload: { name: 'Renamed truck' },
    });
    expect(untouched.statusCode, untouched.body).toBe(200);
    for (const customFields of [{ unknown: null }, {}]) {
      const response = await app.inject({
        method: 'PATCH',
        url: `/v1/vehicles/${vehicleId}`,
        headers: headers(),
        payload: { customFields },
      });
      expect(response.statusCode, response.body).toBe(400);
      expect(response.json().errors).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            field: `customFields.${'unknown' in customFields ? 'unknown' : 'cost_centre'}`,
          }),
        ])
      );
    }
    const missingCreate = await app.inject({
      method: 'POST',
      url: '/v1/vehicles',
      headers: headers(),
      payload: { name: 'Missing', plateNumber: 'NONE' },
    });
    expect(missingCreate.statusCode, missingCreate.body).toBe(400);
    const saved = await app.inject({
      method: 'PATCH',
      url: `/v1/vehicles/${vehicleId}`,
      headers: headers(),
      payload: { customFields: { cost_centre: 'North' } },
    });
    expect(saved.statusCode, saved.body).toBe(200);
    expect(saved.json().customFields).toEqual({ cost_centre: 'North' });
    const used = await app.inject({
      method: 'PATCH',
      url: `/v1/custom-fields/${id}`,
      headers: headers(),
      payload: { options: ['South'] },
    });
    expect(used.statusCode, used.body).toBe(409);
    expect(used.json().detail).toContain('1 vehicle');
    const deleted = await app.inject({
      method: 'DELETE',
      url: `/v1/custom-fields/${id}`,
      headers: headers(),
    });
    expect(deleted.statusCode, deleted.body).toBe(204);
    expect(
      await prisma.vehicle.findFirst({ where: { id: vehicleId, organizationId: orgId } })
    ).toMatchObject({ customFields: {} });
    const detail = await app.inject({
      method: 'GET',
      url: `/v1/vehicles/${vehicleId}`,
      headers: headers(),
    });
    expect(detail.json().customFields).toEqual({});
  });
});
