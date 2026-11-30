import websocket from '@fastify/websocket';
import Fastify, { type FastifyInstance } from 'fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import streamRoutes from '../stream.js';

/**
 * The socket's handshake, without any database.
 *
 * Delivery itself needs Prisma and telemetry, so it is pinned by the
 * two-organisation integration suite instead. What is asserted here is the
 * gate in front of it: a connection with no organisation is closed, and one
 * person cannot hold more than a handful of sockets. `ADMIN` never touches
 * the database in the visibility check, so no stubbing is needed.
 */

interface Started {
  app: FastifyInstance;
  port: number;
}

async function startApp(organizationId?: string): Promise<Started> {
  const app = Fastify();
  await app.register(websocket);
  app.addHook('onRequest', async (request) => {
    if (organizationId) {
      request.organizationId = organizationId;
      request.userId = 'stream-test-user';
      request.role = 'ADMIN';
    }
  });
  await app.register(streamRoutes);
  await app.listen({ host: '127.0.0.1', port: 0 });
  const address = app.server.address();
  const port = typeof address === 'object' && address !== null ? address.port : 0;
  return { app, port };
}

function connect(port: number): WebSocket {
  return new WebSocket(`ws://127.0.0.1:${port}/v1/fleet/stream`);
}

/**
 * The server's answer to one connection attempt.
 *
 * A rejected socket still opens first: the handshake completes, and only then
 * does the handler see there is no organisation and close it. So the close
 * code — not the open — is the verdict.
 */
function closeCode(socket: WebSocket, timeoutMs = 5000): Promise<number> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('socket never closed')), timeoutMs);
    socket.onclose = (event) => {
      clearTimeout(timer);
      resolve(event.code);
    };
  });
}

function settled(socket: WebSocket): Promise<void> {
  if (socket.readyState === WebSocket.OPEN) return Promise.resolve();
  return new Promise((resolve) => {
    socket.onopen = () => resolve();
  });
}

let started: Started[] = [];

beforeEach(() => {
  started = [];
});

afterEach(async () => {
  for (const { app } of started) {
    await app.close().catch(() => undefined);
  }
});

describe('GET /v1/fleet/stream', () => {
  it('is registered as a route', async () => {
    const { app, port } = await startApp('org-a');
    started.push({ app, port });
    expect(app.hasRoute({ method: 'GET', url: '/v1/fleet/stream' })).toBe(true);
  });

  it('closes a connection with no organisation', async () => {
    const { app, port } = await startApp();
    started.push({ app, port });
    await expect(closeCode(connect(port))).resolves.toBe(4401);
  });

  it('holds five sockets per person and refuses the sixth', async () => {
    const { app, port } = await startApp('org-a');
    started.push({ app, port });
    const sockets = Array.from({ length: 5 }, () => connect(port));
    for (const socket of sockets) {
      await settled(socket);
    }
    await expect(closeCode(connect(port))).resolves.toBe(4409);
    for (const socket of sockets) socket.close();
  });
});
