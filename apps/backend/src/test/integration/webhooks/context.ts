/**
 * Outbound Webhooks Integration Tests
 *
 * Exercises the full customer-facing webhook path against a real database and a
 * tiny in-test HTTP server (no external network):
 *   - the dispatch hook in saveEvents creates a WebhookDelivery and POSTs the
 *     signed payload, ending in DELIVERED;
 *   - the request arrives with a valid X-Routly-Signature and the documented
 *     payload shape;
 *   - the CRUD API is org-scoped and never leaks the raw secret;
 *   - the POST /test endpoint pings the endpoint.
 *
 * Uses SKIP_AUTH=true with x-test-* headers (mirrors the other suites).
 * Gated on RUN_INTEGRATION_TESTS. Run alone (see file header in the task).
 */

import http from 'node:http';
import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe } from 'vitest';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';
// This suite delivers to a loopback (127.0.0.1) in-test server, which the SSRF
// guard blocks by default — opt into private targets for the test only.
process.env.WEBHOOK_ALLOW_PRIVATE_TARGETS = 'true';

const shouldRunIntegrationTests = process.env.RUN_INTEGRATION_TESTS === 'true';
export const describeIntegration = shouldRunIntegrationTests ? describe : describe.skip;

interface CapturedRequest {
  headers: http.IncomingHttpHeaders;
  body: string;
}

export let app: FastifyInstance;
export let prisma: PrismaClient;
export let testOrgId: string;
export let otherOrgId: string;
let testUserId: string;
export let vehicleId: string;

let server: http.Server;
export let serverUrl: string;
export const received: CapturedRequest[] = [];
let nextStatus = 200;

export function authHeaders(orgId = testOrgId) {
  return {
    'x-test-org-id': orgId,
    'x-test-user-id': testUserId,
    'x-test-role': 'ADMIN',
  };
}

export function headersFor(role: 'MANAGER' | 'USER') {
  return { ...authHeaders(), 'x-test-role': role };
}

export async function waitFor(
  predicate: () => boolean | Promise<boolean>,
  timeoutMs = 5000
): Promise<void> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await predicate()) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  if (!(await predicate())) throw new Error('Timed out waiting for condition');
}

export function setNextStatus(status: number) {
  nextStatus = status;
}

export function registerOutboundFixtures() {
  beforeAll(async () => {
    // Local sink server that records every inbound request.
    server = http.createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (c) => chunks.push(c as Buffer));
      req.on('end', () => {
        received.push({ headers: req.headers, body: Buffer.concat(chunks).toString('utf8') });
        res.statusCode = nextStatus;
        res.end('ok');
      });
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    const addr = server.address();
    if (addr && typeof addr === 'object') serverUrl = `http://127.0.0.1:${addr.port}/hook`;

    const { buildApp } = await import('../../../app.js');
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: 'test-webhooks-integration' },
      update: {},
      create: { name: 'Test Webhooks Org', slug: 'test-webhooks-integration' },
    });
    testOrgId = org.id;

    const other = await prisma.organization.upsert({
      where: { slug: 'test-webhooks-other' },
      update: {},
      create: { name: 'Other Webhooks Org', slug: 'test-webhooks-other' },
    });
    otherOrgId = other.id;

    const user = await prisma.user.upsert({
      where: { email: 'webhooks@integration.com' },
      update: { organizationId: testOrgId, role: 'ADMIN' },
      create: {
        email: 'webhooks@integration.com',
        name: 'WH User',
        role: 'ADMIN',
        organizationId: testOrgId,
      },
    });
    testUserId = user.id;

    const vehicle = await prisma.vehicle.create({
      data: { name: 'WH Vehicle', plateNumber: 'WH-001', organizationId: testOrgId },
    });
    vehicleId = vehicle.id;
  });

  afterAll(async () => {
    if (prisma) {
      await prisma.webhookDelivery.deleteMany({
        where: { subscription: { organizationId: { in: [testOrgId, otherOrgId] } } },
      });
      await prisma.webhookSubscription.deleteMany({
        where: { organizationId: { in: [testOrgId, otherOrgId] } },
      });
      await prisma.event.deleteMany({ where: { vehicleId } });
      await prisma.vehicle.deleteMany({ where: { organizationId: testOrgId } });
      await prisma.user.deleteMany({ where: { organizationId: testOrgId } });
      await prisma.organization.deleteMany({ where: { id: { in: [testOrgId, otherOrgId] } } });
    }
    if (app) await app.close();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  });

  beforeEach(async () => {
    received.length = 0;
    nextStatus = 200;
    await prisma.webhookDelivery.deleteMany({
      where: { subscription: { organizationId: { in: [testOrgId, otherOrgId] } } },
    });
    await prisma.webhookSubscription.deleteMany({
      where: { organizationId: { in: [testOrgId, otherOrgId] } },
    });
    await prisma.event.deleteMany({ where: { vehicleId } });
    await prisma.activity.deleteMany({ where: { vehicleId } });
  });
}
export async function createSubscription(body: Record<string, unknown>, orgId = testOrgId) {
  return app.inject({
    method: 'POST',
    url: '/v1/admin/webhooks',
    headers: authHeaders(orgId),
    payload: { url: serverUrl, ...body },
  });
}
