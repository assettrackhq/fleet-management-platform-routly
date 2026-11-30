/**
 * The unit properties panel (#108) against a real database: the new profile
 * and tracker fields round-trip, the vehicle routes no longer take or give the
 * tracker password (a device secret since #109), and every save is audited.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-vehicle-properties';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let userId: string;
let vehicleId: string;
const originalKey = process.env.SECRETS_MASTER_KEY;

const headers = (role = 'ADMIN') => ({
  'x-test-org-id': orgId,
  'x-test-user-id': userId,
  'x-test-role': role,
});

function call(method: 'GET' | 'POST' | 'PATCH', url: string, role = 'ADMIN', payload?: object) {
  return app.inject({ method, url, headers: headers(role), payload });
}

type AuditRow = Awaited<ReturnType<PrismaClient['auditLog']['findMany']>>[number];

/** What a save changed, as the audit row records it. */
const changes = (row: AuditRow) =>
  row.changes as { before?: Record<string, unknown>; after?: Record<string, unknown> } | null;

/**
 * The vehicle's audit trail, once a row the test is waiting for has landed: the
 * route does not await the insert, and a row count says nothing about which
 * insert arrived. Ordered with an id tie-breaker, as two rows can share a
 * millisecond.
 */
async function auditRows(until: (row: AuditRow) => boolean) {
  let rows: AuditRow[] = [];
  for (let attempt = 0; attempt < 20; attempt++) {
    rows = await prisma.auditLog.findMany({
      where: { organizationId: orgId, targetId: vehicleId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    if (rows.some(until)) break;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  return rows;
}

describeIntegration('Vehicle properties', () => {
  beforeAll(async () => {
    process.env.SECRETS_MASTER_KEY = 'c'.repeat(64);
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: SLUG },
      update: {},
      create: { name: 'Vehicle properties', slug: SLUG },
    });
    orgId = org.id;
    const user = await prisma.user.upsert({
      where: { email: 'properties@integration.com' },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: {
        email: 'properties@integration.com',
        name: 'Prop Admin',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    userId = user.id;
  });

  afterAll(async () => {
    if (originalKey === undefined) delete process.env.SECRETS_MASTER_KEY;
    else process.env.SECRETS_MASTER_KEY = originalKey;
    if (!prisma) return;
    await prisma.auditLog.deleteMany({ where: { organizationId: orgId } });
    await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    await prisma.user.deleteMany({ where: { organizationId: orgId } });
    await prisma.organization.deleteMany({ where: { id: orgId } });
    await app?.close();
  });

  it('creates a unit with its profile, tracker fields and password', async () => {
    const res = await call('POST', '/v1/vehicles', 'ADMIN', {
      name: 'Profiled van',
      plateNumber: 'PRP 108',
      vehicleType: 'VAN',
      fuelType: 'DIESEL',
      payloadKg: 1200,
      initialEngineHours: 340,
      registrationExpiry: '2027-03-01',
      icon: 'van',
      notes: 'Left mirror replaced',
      simPhone: '+48 600 000 108',
      deviceInstalledAt: '2026-09-01',
    });
    expect(res.statusCode, res.body).toBe(201);
    vehicleId = res.json().id;
    expect(res.json()).toMatchObject({ vehicleType: 'VAN', fuelType: 'DIESEL', payloadKg: 1200 });
  });

  it('reads the profile back, with no tracker password on the detail', async () => {
    const res = await call('GET', `/v1/vehicles/${vehicleId}`);
    expect(res.json()).toMatchObject({
      simPhone: '+48 600 000 108',
      notes: 'Left mirror replaced',
      createdBy: 'Prop Admin',
    });
    expect(res.json()).not.toHaveProperty('devicePassword');
  });

  it('does not manufacture a Device from vehicle profile fields', async () => {
    expect(await prisma.deviceAssignment.count({ where: { vehicleId } })).toBe(0);
  });

  it('deactivates through PATCH and audits it', async () => {
    const res = await call('PATCH', `/v1/vehicles/${vehicleId}`, 'ADMIN', { isActive: false });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json().isActive).toBe(false);

    const deactivated = (row: AuditRow) => changes(row)?.after?.isActive === false;
    const rows = await auditRows(deactivated);
    expect(rows.map((row) => row.action)).toContain('vehicle.created');
    expect(rows.find(deactivated)?.action).toBe('vehicle.updated');
  });

  it('rejects tracker identity fields on vehicle writes', async () => {
    const res = await call('PATCH', `/v1/vehicles/${vehicleId}`, 'ADMIN', { provider: 'flespi' });
    expect(res.statusCode, res.body).toBe(400);
  });

  it('audits the status route too', async () => {
    const res = await call('PATCH', `/v1/vehicles/${vehicleId}/status`, 'MANAGER', {
      isActive: true,
    });
    expect(res.statusCode, res.body).toBe(200);
    const reactivated = (row: AuditRow) => changes(row)?.after?.isActive === true;
    const rows = await auditRows(reactivated);
    const row = rows.find(reactivated);
    expect(row?.action).toBe('vehicle.updated');
    expect(row?.changes).toMatchObject({ before: { isActive: false }, after: { isActive: true } });
  });
});
