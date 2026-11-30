/**
 * API key scopes, enforced on a live app with real keys.
 *
 * Runs with SKIP_AUTH=false: under SKIP_AUTH the whole `/v1` tree skips the
 * auth hook, and with it the only place a key is resolved. The keys are
 * minted straight into the table, the way the admin route stores them.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mintApiKey } from '../../services/apiKeys/index.js';

process.env.SKIP_AUTH = 'false';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-api-key-scopes';
const EMAIL = 'owner@api-key-scopes.test';

let app: FastifyInstance;
let prisma: PrismaClient;
let orgId: string;
let ownerId: string;
let vehicleId: string;

async function key(role: 'USER' | 'MANAGER' | 'ADMIN', scopes: string[]) {
  const minted = mintApiKey();
  const row = await prisma.apiKey.create({
    data: {
      organizationId: orgId,
      name: `${role} ${scopes.join(',')}`,
      hash: minted.hash,
      prefix: minted.prefix,
      role,
      scopes,
      createdById: ownerId,
    },
  });
  return { id: row.id, headers: { 'x-api-key': minted.token } };
}

function sendCommand(headers: Record<string, string>, type: string) {
  return app.inject({
    method: 'POST',
    url: `/v1/vehicles/${vehicleId}/commands`,
    headers,
    payload: { type },
  });
}

async function cleanUp() {
  const org = await prisma.organization.findUnique({ where: { slug: SLUG } });
  if (!org) return;
  await prisma.auditLog.deleteMany({ where: { organizationId: org.id } });
  await prisma.deviceCommand.deleteMany({ where: { organizationId: org.id } });
  await prisma.apiKey.deleteMany({ where: { organizationId: org.id } });
  await prisma.vehicle.deleteMany({ where: { organizationId: org.id } });
  await prisma.user.deleteMany({ where: { email: EMAIL } });
  await prisma.organization.delete({ where: { id: org.id } });
}

describeIntegration('API key scopes', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;
    await cleanUp();

    const org = await prisma.organization.create({ data: { name: 'Key Scopes', slug: SLUG } });
    orgId = org.id;
    const owner = await prisma.user.create({
      data: { email: EMAIL, name: 'Owner', role: 'ADMIN', organizationId: orgId, archivedAt: null },
    });
    ownerId = owner.id;
    // No telemetry binding: a command that passes every gate is refused by the
    // service, which is still audited — and nothing goes out to a gateway.
    const vehicle = await prisma.vehicle.create({
      data: { name: 'Scoped van', plateNumber: 'KS-001', organizationId: orgId },
    });
    vehicleId = vehicle.id;
  });

  afterAll(async () => {
    if (prisma) await cleanUp();
    if (app) await app.close();
  });

  it('lets a read-only key read', async () => {
    const { headers } = await key('ADMIN', ['read']);
    const res = await app.inject({ method: 'GET', url: '/v1/vehicles', headers });
    expect(res.statusCode).toBe(200);
  });

  it('refuses a read-only key a write, naming the scope', async () => {
    const { headers } = await key('ADMIN', ['read']);
    const res = await app.inject({
      method: 'POST',
      url: '/v1/geofences',
      headers,
      payload: {},
    });
    expect(res.statusCode).toBe(403);
    expect(res.json().detail ?? res.json().message).toMatch(/'write'/);
  });

  it('refuses an ADMIN key without the admin scope in /v1/admin', async () => {
    const { headers } = await key('ADMIN', ['read', 'write']);
    const res = await app.inject({ method: 'GET', url: '/v1/admin/webhooks', headers });
    expect(res.statusCode).toBe(403);
    expect(res.json().detail ?? res.json().message).toMatch(/'admin'/);
  });

  it('refuses the admin area behind an encoded path too', async () => {
    const { headers } = await key('ADMIN', ['read', 'write']);
    const res = await app.inject({ method: 'GET', url: '/v1/%61dmin/webhooks', headers });
    expect(res.statusCode).toBe(403);
  });

  it('admits an ADMIN key with the admin scope', async () => {
    const { headers } = await key('ADMIN', ['read', 'admin']);
    const res = await app.inject({ method: 'GET', url: '/v1/admin/webhooks', headers });
    expect(res.statusCode).toBe(200);
  });

  it('still applies the role under a scope: a USER key with admin is refused', async () => {
    const { headers } = await key('USER', ['read', 'admin']);
    const res = await app.inject({ method: 'GET', url: '/v1/admin/webhooks', headers });
    expect(res.statusCode).toBe(403);
  });

  it('refuses a command to a key with write but not commands', async () => {
    const { headers } = await key('ADMIN', ['read', 'write']);
    const res = await sendCommand(headers, 'REQUEST_POSITION');
    expect(res.statusCode).toBe(403);
    expect(res.json().detail ?? res.json().message).toMatch(/'commands'/);
  });

  it('refuses ENGINE_STOP to an ADMIN key without commands:control', async () => {
    const { headers } = await key('ADMIN', ['read', 'write', 'commands']);
    const res = await sendCommand({ ...headers, 'idempotency-key': 'stop-1' }, 'ENGINE_STOP');
    expect(res.statusCode).toBe(403);
    expect(res.json().detail ?? res.json().message).toMatch(/'commands:control'/);
  });

  it('refuses ENGINE_STOP without an Idempotency-Key even with the scope', async () => {
    const { headers } = await key('ADMIN', ['read', 'write', 'commands:control']);
    const res = await sendCommand(headers, 'ENGINE_STOP');
    expect(res.statusCode).toBe(400);
    expect(res.json().detail ?? res.json().message).toMatch(/Idempotency-Key/);
  });

  it('passes every gate with scope and key, and audits the attempt as the key', async () => {
    const { id, headers } = await key('ADMIN', ['read', 'write', 'commands:control']);
    const res = await sendCommand({ ...headers, 'idempotency-key': 'stop-2' }, 'ENGINE_STOP');
    // Past the scope, the key and the role: the service refuses a vehicle with
    // no telemetry binding, and that refusal is what gets audited.
    expect(res.statusCode).toBe(400);

    let row = null;
    for (let attempt = 0; attempt < 20 && !row; attempt++) {
      row = await prisma.auditLog.findFirst({
        where: { organizationId: orgId, action: 'device.command.sent', apiKeyId: id },
      });
      if (!row) await new Promise((resolve) => setTimeout(resolve, 50));
    }
    expect(row).toMatchObject({ actorType: 'API_KEY', apiKeyId: id, actorId: ownerId });
  });
});
