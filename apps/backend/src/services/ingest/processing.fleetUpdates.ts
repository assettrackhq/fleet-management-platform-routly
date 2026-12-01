import type { FastifyInstance } from 'fastify';
import type { MessageContext } from 'fleet-telematics-analytics';
import type { NormalizedMessage } from '../../types/index.js';
import { type FleetUpdate, publishFleetUpdates } from '../fleetStream/bus.js';

// The live map's deltas: one announcement per organisation per stored
// vehicle, made after the events and activities above are written, so the
// rows built from it carry the states and last event this batch produced
// (a trip's closing message included). Fire-and-forget — a slow broker must
// not slow the webhook answer — and only for what was actually persisted.
// Runs for the sync path and the buffer worker alike, because both run this
// pipeline.
export function announceFleetUpdates(
  fastify: FastifyInstance,
  normalizedMessages: NormalizedMessage[],
  messageContexts: MessageContext[],
  storedCount: number
): void {
  if (storedCount > 0) {
    const stored = new Set(normalizedMessages);
    const seen = new Set<string>();
    const byOrg = new Map<string, string[]>();
    for (const context of messageContexts) {
      if (!stored.has(context.message)) continue;
      const key = `${context.organizationId}:${context.vehicleId}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const ids = byOrg.get(context.organizationId) ?? [];
      ids.push(context.vehicleId);
      byOrg.set(context.organizationId, ids);
    }
    if (byOrg.size > 0) {
      const batch: FleetUpdate[] = [...byOrg].map(([organizationId, vehicleIds]) => ({
        organizationId,
        vehicleIds,
      }));
      void publishFleetUpdates(fastify, batch).catch((error: unknown) =>
        fastify.log.warn({ err: error }, 'Fleet stream publish failed')
      );
    }
  }
}
