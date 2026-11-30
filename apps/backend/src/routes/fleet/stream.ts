import type { FastifyInstance, FastifyRequest } from 'fastify';
import { closeFleetStreamBus } from '../../services/fleetStream/bus.js';
import { type StreamSocket, startStreamSession } from '../../services/fleetStream/session.js';

/**
 * The live fleet as deltas, not polls.
 *
 * The client loads `GET /v1/fleet/live` once as the snapshot; this socket only
 * sends what moved since. Messages are `{ type: 'vehicle', vehicle }` with the
 * vehicle in exactly the snapshot's shape, coalesced per vehicle, plus a ping
 * every 30 s so a proxy in front does not idle the connection out.
 */

/** A socket per tab is normal; five per person is a runaway loop. */
const MAX_SOCKETS_PER_USER = 5;

const socketsByUser = new Map<string, Set<StreamSocket>>();

export default async function streamRoutes(fastify: FastifyInstance) {
  fastify.addHook('onClose', async () => {
    await closeFleetStreamBus();
  });

  fastify.get(
    '/v1/fleet/stream',
    {
      websocket: true,
      schema: {
        operationId: 'subscribeFleetStream',
        summary: 'Subscribe to live fleet updates',
        description:
          'WebSocket. Sends { type: "vehicle", vehicle } deltas in the same shape as a /v1/fleet/live item, scoped to the caller organisation and vehicle grants. Load /v1/fleet/live once as the snapshot; the socket only sends what moved.',
        tags: ['fleet'],
      },
    },
    (socket: StreamSocket, request: FastifyRequest) => {
      const organizationId = request.organizationId;
      if (!organizationId) {
        socket.close(4401, 'Missing organisation');
        return;
      }
      const userKey = request.userId ?? 'anonymous';
      let owned = socketsByUser.get(userKey);
      if (!owned) {
        owned = new Set<StreamSocket>();
        socketsByUser.set(userKey, owned);
      }
      if (owned.size >= MAX_SOCKETS_PER_USER) {
        socket.close(4409, 'Too many live streams');
        return;
      }
      owned.add(socket);

      // Registered before any await: a socket that closes while the session
      // is still being set up must still give its slot back.
      let closed = false;
      let teardown: (() => void) | null = null;
      const onGone = () => {
        if (closed) return;
        closed = true;
        owned.delete(socket);
        if (owned.size === 0) socketsByUser.delete(userKey);
        teardown?.();
      };
      socket.on('close', onGone);
      socket.on('error', onGone);

      startStreamSession(fastify, socket, {
        organizationId,
        userId: request.userId,
        role: request.role,
        actorType: request.actorType,
        apiKeyId: request.apiKeyId,
      })
        .then((stop) => {
          teardown = stop;
          if (closed) stop();
        })
        .catch((error: unknown) => {
          fastify.log.warn({ err: error }, 'Fleet stream setup failed');
          socket.close(4500, 'Stream unavailable');
        });
    }
  );
}
