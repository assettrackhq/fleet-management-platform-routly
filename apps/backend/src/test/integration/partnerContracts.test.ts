/**
 * Response contracts for the partner routes that talk to Flespi.
 *
 * Storing a token tests it against Flespi first; testing, syncing and
 * allocating all go through the token. None of that ran anywhere before,
 * because it takes a Flespi account. Flespi is played by the loopback stub,
 * and the response check (which throws under NODE_ENV=test) turns any
 * schema the handlers do not keep into a 500.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import { randomBytes } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  FLESPI_DEVICE,
  type GatewayStub,
  GOOD_FLESPI_TOKEN,
  startGatewayStub,
} from './support/gatewayStub.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const PREFIX = 'test-partner-contracts';

let app: FastifyInstance;
let prisma: PrismaClient;
let gateway: GatewayStub;
let integratorId: string;
let dealerId: string;
let customerId: string;
let deviceId: string;

const headers = {
  'x-test-org-id': `${PREFIX}-ops`,
  'x-test-user-id': `${PREFIX}-root`,
  'x-test-role': 'SUPER_ADMIN',
};

async function call(method: 'GET' | 'POST' | 'PUT' | 'DELETE', url: string, payload?: object) {
  return app.inject({ method, url, headers, ...(payload && { payload }) });
}

describeIntegration('Response contracts: partners against Flespi', () => {
  beforeAll(async () => {
    gateway = await startGatewayStub();
    // Read when the Flespi registry module loads, so before the app is built.
    process.env.FLESPI_API_URL = gateway.url;
    process.env.SECRETS_MASTER_KEY = randomBytes(32).toString('hex');

    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    // The super-admin's own organisation, which SKIP_AUTH resolves by slug.
    await prisma.organization.upsert({
      where: { slug: `${PREFIX}-ops` },
      update: {},
      create: { name: 'Partner Ops', slug: `${PREFIX}-ops` },
    });
  });

  afterAll(async () => {
    if (prisma) {
      const partners = await prisma.partner.findMany({
        where: { slug: { startsWith: PREFIX } },
        select: { id: true },
      });
      const ids = partners.map((p) => p.id);
      const orgs = await prisma.organization.findMany({
        where: { slug: { startsWith: PREFIX } },
        select: { id: true },
      });
      const orgIds = orgs.map((o) => o.id);
      await prisma.device.deleteMany({ where: { partnerId: { in: ids } } });
      await prisma.partnerChannel.deleteMany({ where: { partnerId: { in: ids } } });
      await prisma.partnerCredential.deleteMany({ where: { partnerId: { in: ids } } });
      await prisma.vehicle.deleteMany({ where: { organizationId: { in: orgIds } } });
      await prisma.organization.deleteMany({ where: { id: { in: orgIds } } });
      await prisma.partner.deleteMany({ where: { parentId: { in: ids } } });
      await prisma.partner.deleteMany({ where: { id: { in: ids } } });
    }
    if (app) await app.close();
    if (gateway) await gateway.close();
    delete process.env.FLESPI_API_URL;
  });

  it('creates an integrator and a dealer under it', async () => {
    const integrator = await call('POST', '/v1/admin/partners', {
      name: 'Integrator',
      slug: `${PREFIX}-integrator`,
    });
    expect(integrator.statusCode).toBe(201);
    integratorId = integrator.json().id;

    const dealer = await call('POST', '/v1/admin/partners', {
      name: 'Dealer',
      slug: `${PREFIX}-dealer`,
      parentId: integratorId,
    });
    expect(dealer.statusCode).toBe(201);
    dealerId = dealer.json().id;

    const customer = await prisma.organization.create({
      data: { name: 'Customer', slug: `${PREFIX}-customer`, partnerId: dealerId },
    });
    customerId = customer.id;
  });

  it('stores a token after checking it, and keeps only a hint', async () => {
    const res = await call('PUT', `/v1/admin/partners/${integratorId}/credential`, {
      token: GOOD_FLESPI_TOKEN,
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ lastCheckOk: true, provider: 'flespi' });
    expect(res.body).not.toContain(GOOD_FLESPI_TOKEN);
  });

  it('records a token Flespi refuses, rather than refusing to store it', async () => {
    const res = await call('PUT', `/v1/admin/partners/${dealerId}/credential`, {
      token: 'flespi-revoked-token-000000',
    });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ lastCheckOk: false, lastCheckError: 'Token is invalid' });
    await call('DELETE', `/v1/admin/partners/${dealerId}/credential`);
  });

  it('tests the inherited token for a dealer with none of its own', async () => {
    const res = await call('POST', `/v1/admin/partners/${dealerId}/credential/test`);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      ok: true,
      error: null,
      tokenOwnerId: integratorId,
      isInherited: true,
    });
  });

  it('syncs the token holder’s inventory', async () => {
    const res = await call('POST', `/v1/admin/partners/${integratorId}/sync`);
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ channels: 1, devices: 1, isInherited: false });

    const channels = await call('GET', `/v1/admin/partners/${integratorId}/channels`);
    expect(channels.statusCode).toBe(200);

    const devices = await call('GET', `/v1/admin/partners/${integratorId}/devices?state=free`);
    expect(devices.statusCode).toBe(200);
    const [device] = devices.json().data;
    expect(device.ident).toBe(FLESPI_DEVICE.configuration.ident);
    deviceId = device.id;
  });

  it('provisions a vehicle despite a required custom field, then gives the device back', async () => {
    await prisma.customFieldDefinition.create({
      data: {
        organizationId: customerId,
        entity: 'VEHICLE',
        key: 'cost_centre',
        label: 'Cost centre',
        type: 'SELECT',
        required: true,
        options: ['North', 'South'],
      },
    });
    const allocated = await call(
      'POST',
      `/v1/admin/partners/${integratorId}/devices/${deviceId}/allocate`,
      { organizationId: customerId, name: 'Truck 1', plateNumber: 'PT-001' }
    );
    expect(allocated.statusCode).toBe(201);
    expect(allocated.json().vehicle).toMatchObject({
      ident: FLESPI_DEVICE.configuration.ident,
      customFields: {},
    });
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: allocated.json().vehicle.id, organizationId: customerId },
    });
    expect(vehicle?.customFields).toEqual({});

    const released = await call(
      'POST',
      `/v1/admin/partners/${integratorId}/devices/${deviceId}/deallocate`
    );
    expect(released.statusCode).toBe(200);
    expect(released.json()).toMatchObject({ deviceId, deactivated: true });
  });

  it('removes a stored token', async () => {
    const res = await call('DELETE', `/v1/admin/partners/${integratorId}/credential`);
    expect(res.statusCode).toBe(204);
  });
});
