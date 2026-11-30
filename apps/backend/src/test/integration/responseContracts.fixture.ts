/**
 * Response contracts for the routes no other suite reaches.
 *
 * Every route here declares a response schema, and under NODE_ENV=test the
 * response check throws on a mismatch, so a 500 in place of the expected
 * status is a schema the handler does not keep. They were left out of the
 * typed-responses sweep because each needs something outside the API: a
 * tracker gateway, a telemetry provider, a Flespi account. The gateways are
 * played by a loopback stub (`support/gatewayStub.ts`).
 *
 * Gated on RUN_INTEGRATION_TESTS, like the rest of the integration suite.
 */

import type { PrismaClient } from '@prisma/client';

import type { FastifyInstance } from 'fastify';

import { afterAll, beforeAll, describe } from 'vitest';
import { installed } from '../deviceRows.js';
import { tripRows } from '../tripRows.js';
import { type GatewayStub, startGatewayStub } from './support/gatewayStub.js';

process.env.SKIP_AUTH = 'true';

process.env.NODE_ENV = 'test';

export const describeIntegration =
  process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUG = 'test-response-contracts';

export const WEBHOOK_SECRET = 'contract-webhook-secret';

export let app: FastifyInstance;

export let prisma: PrismaClient;

export let gateway: GatewayStub;

let orgId: string;

let userId: string;

export let vehicleId: string;

export const headers = (role = 'ADMIN') => ({
  'x-test-org-id': orgId,
  'x-test-user-id': userId,
  'x-test-role': role,
});

export function registerFixtures() {
  beforeAll(async () => {
    gateway = await startGatewayStub();
    process.env.GENERIC_COMMAND_URL = `${gateway.url}/command`;
    process.env.GENERIC_WEBHOOK_SECRET = WEBHOOK_SECRET;

    const { buildApp } = await import('../../app.js');
    const { resetCommandSenders } = await import('../../services/deviceCommands/index.js');
    resetCommandSenders();
    app = await buildApp({ logger: false });
    await app.ready();
    prisma = app.prisma;

    const org = await prisma.organization.upsert({
      where: { slug: SLUG },
      update: {},
      create: { name: 'Response Contracts', slug: SLUG },
    });
    orgId = org.id;
    const user = await prisma.user.upsert({
      where: { email: 'contracts@integration.com' },
      update: { organizationId: orgId, role: 'ADMIN' },
      create: {
        email: 'contracts@integration.com',
        name: 'Contracts',
        role: 'ADMIN',
        organizationId: orgId,
      },
    });
    userId = user.id;
    const vehicle = await prisma.vehicle.create({
      data: {
        ...installed(orgId, {
          provider: 'generic',
          providerDeviceId: 'gw-device-1',
          ident: 'contract-ident-1',
        }),
        name: 'Contract van',
        plateNumber: 'CT-001',
        organizationId: orgId,
      },
    });
    vehicleId = vehicle.id;
  });

  afterAll(async () => {
    if (prisma && orgId) {
      await prisma.deviceCommand.deleteMany({ where: { organizationId: orgId } });
      await prisma.event.deleteMany({ where: { vehicleId } });
      await tripRows(prisma).deleteMany({ where: { vehicleId } });
      await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
      await prisma.user.deleteMany({ where: { organizationId: orgId } });
      await prisma.organization.deleteMany({ where: { id: orgId } });
    }
    if (app) await app.close();
    if (gateway) await gateway.close();
    delete process.env.GENERIC_COMMAND_URL;
    delete process.env.GENERIC_WEBHOOK_SECRET;
  });
}
