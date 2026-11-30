import type { FastifyInstance } from 'fastify';
import { readStreamAccess, type StreamPrincipal } from './access.js';
import { canDeliver, type FleetUpdate, subscribeFleetUpdates } from './bus.js';
import { getLiveRowsByIds, type LiveStreamVehicle } from './liveRow.js';

/** Heartbeat: well under the proxy's read timeout (see deploy nginx). */
const HEARTBEAT_MS = 30_000;
/** Past this much unsent, the next batch carries the news instead. */
const SEND_HIGH_WATER_MARK = 256 * 1024;
/** How long a socket trusts its standing and grants before reading them again. */
const ACCESS_TTL_MS = 30_000;
const OPEN = 1;

export interface StreamSocket {
  readonly readyState: number;
  readonly bufferedAmount: number;
  send(data: string): void;
  ping(): void;
  close(code?: number, reason?: string): void;
  on(event: 'close' | 'error' | 'message', listener: () => void): void;
}

/**
 * One row build per announcement, however many sockets of the organisation
 * hear it: the hub hands every handler the same update object, so it keys the
 * build. Each socket then sends only the rows its grants allow.
 */
const rowsByUpdate = new WeakMap<FleetUpdate, Promise<Map<string, LiveStreamVehicle>>>();

function rowsFor(
  fastify: FastifyInstance,
  update: FleetUpdate
): Promise<Map<string, LiveStreamVehicle>> {
  let rows = rowsByUpdate.get(update);
  if (!rows) {
    rows = getLiveRowsByIds(fastify, update.organizationId, update.vehicleIds);
    rowsByUpdate.set(update, rows);
  }
  return rows;
}

function sendVehicle(socket: StreamSocket, vehicle: LiveStreamVehicle): void {
  if (socket.readyState !== OPEN) return;
  // Backpressure: drop and coalesce. The next announcement for the same
  // vehicle carries newer state anyway; a slow reader gets the latest, not
  // the backlog.
  if (socket.bufferedAmount > SEND_HIGH_WATER_MARK) return;
  socket.send(JSON.stringify({ type: 'vehicle', vehicle }));
}

/**
 * Serve one socket until it closes: subscribe to its organisation, keep its
 * standing current, send rows. Resolves to the teardown; rejects when the
 * subscription cannot be made, and the caller closes the socket.
 */
export async function startStreamSession(
  fastify: FastifyInstance,
  socket: StreamSocket,
  principal: StreamPrincipal & { organizationId: string }
): Promise<() => void> {
  const { organizationId } = principal;
  let audience = { organizationId, accessibleVehicleIds: null as string[] | null };
  let revoked = false;

  // The standing is re-read on a timer, not only grants: a person removed,
  // banned or demoted since the upgrade stops streaming within the TTL.
  const refreshAccess = async () => {
    const access = await readStreamAccess(fastify, principal);
    if (!access.ok) {
      revoked = true;
      socket.close(access.code, access.reason);
      return;
    }
    audience = { organizationId, accessibleVehicleIds: access.accessibleVehicleIds };
  };
  await refreshAccess();
  if (revoked) return () => undefined;

  // The latest announcement per vehicle, not a queue of every one: a slow
  // socket owes at most one row per vehicle, and it is the newest.
  const waiting = new Map<string, FleetUpdate>();
  let draining = false;
  const drain = async () => {
    if (draining) return;
    draining = true;
    try {
      while (waiting.size > 0 && !revoked) {
        const batch = [...waiting];
        waiting.clear();
        for (const [vehicleId, update] of batch) {
          if (!canDeliver(audience, update, vehicleId)) continue;
          const vehicle = (await rowsFor(fastify, update)).get(vehicleId);
          if (vehicle) sendVehicle(socket, vehicle);
        }
      }
    } catch (error) {
      fastify.log.warn({ err: error }, 'Fleet stream delivery failed');
    } finally {
      draining = false;
    }
  };

  const unsubscribe = await subscribeFleetUpdates(fastify, organizationId, (update) => {
    for (const vehicleId of update.vehicleIds) {
      // Re-inserted so it drains in arrival order of its latest move.
      waiting.delete(vehicleId);
      waiting.set(vehicleId, update);
    }
    void drain();
  });

  const heartbeat = setInterval(() => {
    if (socket.readyState !== OPEN) return;
    try {
      socket.ping();
    } catch {
      // A half-open socket dies on its next send; nothing to do here.
    }
  }, HEARTBEAT_MS);
  const recheck = setInterval(() => {
    refreshAccess().catch((error: unknown) =>
      fastify.log.warn({ err: error }, 'Fleet stream access re-check failed')
    );
  }, ACCESS_TTL_MS);

  return () => {
    clearInterval(heartbeat);
    clearInterval(recheck);
    waiting.clear();
    void unsubscribe().catch(() => undefined);
  };
}
