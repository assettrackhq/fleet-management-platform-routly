/**
 * GET /v1/fleet/stream over a real socket, end to end.
 *
 * A listening app, real API keys checked at the upgrade, real Redis pub/sub
 * between the webhook and the socket, telemetry stored in Postgres. Two
 * organisations each hold a socket; a webhook batch for one of them must
 * reach that socket as a full live row and never the other.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { mintApiKey } from '../../services/apiKeys/index.js';
import { installed } from '../deviceRows.js';
import { tripRows } from '../tripRows.js';

const ENV = {
  SKIP_AUTH: 'false',
  NODE_ENV: 'test',
  // The subscriber is a real Redis connection; the in-memory double has none.
  REDIS_MOCK: 'false',
  CLICKHOUSE_MOCK: 'false',
  TELEMETRY_BACKEND: 'postgres',
  GENERIC_WEBHOOK_SECRET: 'fleet-stream-socket-secret',
};
Object.assign(process.env, ENV);

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

const SLUGS = ['test-stream-socket-a', 'test-stream-socket-b'] as const;
const IDENTS = ['stream-socket-ident-a', 'stream-socket-ident-b'] as const;

interface Tenant {
  orgId: string;
  vehicleId: string;
  ident: string;
  apiKey: string;
}

let app: FastifyInstance;
let prisma: PrismaClient;
let baseUrl: string;
let tenants: Tenant[] = [];

/** Every message a socket received, and a way to wait for the next one. */
interface Listener {
  socket: WebSocket;
  messages: Array<{ type: string; vehicle: Record<string, unknown> }>;
}

function open(apiKey?: string): Promise<Listener> {
  const socket = new WebSocket(`${baseUrl.replace(/^http/, 'ws')}/v1/fleet/stream`, {
    headers: apiKey ? { 'x-api-key': apiKey } : {},
  } as unknown as string[]);
  const listener: Listener = { socket, messages: [] };
  socket.onmessage = (event) => listener.messages.push(JSON.parse(String(event.data)));
  return new Promise((resolve, reject) => {
    socket.onopen = () => resolve(listener);
    socket.onerror = () => reject(new Error('upgrade refused'));
  });
}

async function waitFor<T>(read: () => T | undefined, timeoutMs = 5000): Promise<T> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const value = read();
    if (value !== undefined) return value;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('timed out');
}

function postBatch(ident: string, latitude: number, longitude: number) {
  return app.inject({
    method: 'POST',
    url: '/webhook/generic',
    headers: { 'x-webhook-secret': ENV.GENERIC_WEBHOOK_SECRET },
    payload: [{ ident, timestamp: new Date().toISOString(), latitude, longitude }],
  });
}

async function cleanUp() {
  const orgs = await prisma.organization.findMany({ where: { slug: { in: [...SLUGS] } } });
  const ids = orgs.map((org) => org.id);
  await prisma.apiKey.deleteMany({ where: { organizationId: { in: ids } } });
  const vehicleIds = (
    await prisma.vehicle.findMany({ where: { organizationId: { in: ids } }, select: { id: true } })
  ).map((vehicle) => vehicle.id);
  // Whatever the pipeline derived from the batches.
  await prisma.event.deleteMany({ where: { vehicleId: { in: vehicleIds } } });
  await prisma.activity.deleteMany({ where: { vehicleId: { in: vehicleIds } } });
  await tripRows(prisma).deleteMany({ where: { vehicleId: { in: vehicleIds } } });
  await prisma.vehicle.deleteMany({ where: { organizationId: { in: ids } } });
  await prisma.user.deleteMany({ where: { organizationId: { in: ids } } });
  await prisma.organization.deleteMany({ where: { id: { in: ids } } });
}

describeIntegration('GET /v1/fleet/stream over a socket', () => {
  beforeAll(async () => {
    const { buildApp } = await import('../../app.js');
    app = await buildApp({ logger: false });
    await app.listen({ host: '127.0.0.1', port: 0 });
    const address = app.server.address();
    baseUrl = `http://127.0.0.1:${typeof address === 'object' && address ? address.port : 0}`;
    prisma = app.prisma;
    await cleanUp();

    tenants = await Promise.all(
      SLUGS.map(async (slug, index) => {
        const org = await prisma.organization.create({ data: { name: slug, slug } });
        const owner = await prisma.user.create({
          data: {
            email: `owner@${slug}.test`,
            name: 'Owner',
            role: 'ADMIN',
            organizationId: org.id,
          },
        });
        const vehicle = await prisma.vehicle.create({
          data: {
            ...installed(org.id, { provider: 'generic', ident: IDENTS[index] }),
            name: `Socket ${index}`,
            plateNumber: `SK-${index}`,
            organizationId: org.id,
          },
        });
        const minted = mintApiKey();
        await prisma.apiKey.create({
          data: {
            organizationId: org.id,
            name: 'stream',
            hash: minted.hash,
            prefix: minted.prefix,
            role: 'ADMIN',
            scopes: ['read'],
            createdById: owner.id,
          },
        });
        return { orgId: org.id, vehicleId: vehicle.id, ident: IDENTS[index], apiKey: minted.token };
      })
    );
    // Seeded past the API, so drop ingest's device index the way the vehicle
    // routes do: it is one Redis key shared with every other file in the run,
    // and a snapshot cached before these rows existed leaves the batches below
    // unmatched — stored, but never announced on the stream.
    await app.cache.delete('device-index:v2');
  });

  afterAll(async () => {
    if (!prisma) return;
    await cleanUp();
    if (app) await app.close();
  });

  it('refuses the upgrade without credentials', async () => {
    await expect(open()).rejects.toThrow('upgrade refused');
    await expect(open('rk_not-a-real-key')).rejects.toThrow('upgrade refused');
  });

  it("delivers a webhook batch to its organisation's socket only", async () => {
    const [a, b] = tenants;
    const socketA = await open(a.apiKey);
    const socketB = await open(b.apiKey);

    const res = await postBatch(a.ident, 59.3293, 18.0686);
    expect(res.statusCode).toBe(200);

    const row = await waitFor(
      () => socketA.messages.find((message) => message.vehicle.id === a.vehicleId)?.vehicle
    );
    expect(row).toMatchObject({
      id: a.vehicleId,
      position: { lat: 59.3293, lon: 18.0686 },
      activeStates: expect.any(Array),
    });
    expect(row).toHaveProperty('primaryState');

    // B's own batch reaches B — proof its socket was listening all along —
    // and A's row never did.
    await postBatch(b.ident, 57.7089, 11.9746);
    await waitFor(() => socketB.messages.find((message) => message.vehicle.id === b.vehicleId));
    expect(socketB.messages.map((message) => message.vehicle.id)).toEqual([b.vehicleId]);
    expect(socketA.messages.map((message) => message.vehicle.id)).toEqual([a.vehicleId]);

    socketA.socket.close();
    socketB.socket.close();
  });
});
