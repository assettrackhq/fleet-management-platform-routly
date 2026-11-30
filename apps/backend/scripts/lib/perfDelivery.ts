import type { PerfVehicle } from './perfFleet.js';
import type { Rng } from './perfRng.js';
import type { Sink } from './perfSink.js';

/** The delivery of a vehicle-day's first event to its organisation's webhook; one in ten failed. */
export async function delivery(
  sink: Sink,
  rng: Rng,
  v: PerfVehicle,
  source: { id: string; timestamp: Date }
) {
  const failed = rng.chance(0.1);
  await sink.add('webhookDelivery', {
    organizationId: v.organizationId,
    subscriptionId: v.subscriptionId,
    eventId: source.id,
    eventOccurredAt: source.timestamp,
    status: failed ? 'FAILED' : 'DELIVERED',
    statusCode: failed ? 500 : 200,
    failureReason: failed ? 'HTTP 500' : null,
    attemptCount: failed ? 3 : 1,
    lastAttemptAt: source.timestamp,
    createdAt: source.timestamp,
  });
}
