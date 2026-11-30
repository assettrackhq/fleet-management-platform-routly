import type { PrismaClient } from '@prisma/client';
import type { FastifyBaseLogger } from 'fastify';
import { vehicleFacts } from '../ingest/batchContext.js';
import { filterMatches } from './matching.js';
import { orgsWithPossibleSubscriptions } from './subscriptionCache.js';
import type { DeliverableSubscription, WebhookEventPayload } from './types.js';
import type { WebhookDispatcher } from './WebhookDispatcher.js';

export { invalidateOrgSubscriptionCache } from './subscriptionCache.js';

/** The client or transaction the outbox writes through. */
type DeliveryDb = Pick<PrismaClient, 'vehicle' | 'webhookSubscription' | 'webhookDelivery'>;

/** A delivery row written, with what its first attempt needs. */
export interface QueuedDelivery {
  deliveryId: string;
  sub: DeliverableSubscription;
  payload: WebhookEventPayload;
}

/** Minimal event shape the dispatch hook needs (already persisted). */
export interface DispatchableEvent {
  /** The event's id, or the closed trip activity's when `source` is `activity`. */
  id: string;
  source?: 'event' | 'activity';
  vehicleId: string;
  type: string;
  timestamp: Date;
  data: Record<string, unknown>;
}

function toDeliverable(sub: {
  id: string;
  organizationId: string;
  url: string;
  secret: string;
  headers: unknown;
}): DeliverableSubscription {
  const headers =
    sub.headers && typeof sub.headers === 'object' && !Array.isArray(sub.headers)
      ? (sub.headers as Record<string, string>)
      : {};
  return {
    id: sub.id,
    organizationId: sub.organizationId,
    url: sub.url,
    secret: sub.secret,
    headers,
  };
}

function buildPayload(event: DispatchableEvent, organizationId: string): WebhookEventPayload {
  return {
    id: event.id,
    type: event.type,
    vehicleId: event.vehicleId,
    timestamp: event.timestamp.toISOString(),
    data: event.data ?? {},
    organizationId,
  };
}

/**
 * After events are committed, fan them out to matching customer webhook
 * subscriptions. For the whole batch:
 *   1. resolve each event's organizationId via its vehicle (one query),
 *   2. short-circuit on a cheap cached "does the org have any enabled subs?"
 *      check so the common zero-subscription org adds no extra queries,
 *   3. load enabled subscriptions for the orgs that do have them (one query),
 *   4. bulk-create the (event × matching subscription) PENDING delivery rows in
 *      a single createMany (with nextRetryAt = now so the sweeper can recover
 *      any immediate attempt lost to a restart), then fire fire-and-forget
 *      immediate attempts.
 *
 * Best-effort: callers MUST treat failures here as non-fatal — this never
 * throws into the ingestion path (the caller wraps it, and we also guard
 * internally) and MUST NOT be awaited on the hot ingestion path.
 */
export async function enqueueWebhookDeliveries(
  prisma: DeliveryDb,
  events: DispatchableEvent[]
): Promise<QueuedDelivery[]> {
  if (events.length === 0) return [];

  const vehicleIds = [...new Set(events.map((e) => e.vehicleId))];
  const vehicles = await vehicleFacts(prisma, vehicleIds);
  const orgByVehicle = new Map([...vehicles].map(([id, v]) => [id, v.organizationId]));

  const orgIds = [...new Set([...vehicles.values()].map((v) => v.organizationId))];
  if (orgIds.length === 0) return [];

  // Cheap short-circuit: skip orgs with no enabled subscriptions (cached).
  const orgsWithSubs = new Set(await orgsWithPossibleSubscriptions(prisma, orgIds));

  const billableEvents: DispatchableEvent[] = [];
  for (const event of events) {
    const organizationId = orgByVehicle.get(event.vehicleId);
    if (!organizationId) continue;
    if (orgsWithSubs.has(organizationId)) billableEvents.push(event);
  }

  if (billableEvents.length === 0) return [];

  // Load subscriptions only for orgs that actually have them.
  const subscriptions = await prisma.webhookSubscription.findMany({
    where: { organizationId: { in: [...orgsWithSubs] }, isEnabled: true },
    select: {
      id: true,
      organizationId: true,
      url: true,
      secret: true,
      headers: true,
      eventTypeFilters: true,
    },
  });

  const subsByOrg = new Map<string, typeof subscriptions>();
  for (const sub of subscriptions) {
    const list = subsByOrg.get(sub.organizationId) ?? [];
    list.push(sub);
    subsByOrg.set(sub.organizationId, list);
  }

  // Plan every (event × matching subscription) delivery for the whole batch.
  type Planned = {
    sub: (typeof subscriptions)[number];
    event: DispatchableEvent;
    payload: WebhookEventPayload;
  };
  const planned: Planned[] = [];

  for (const event of billableEvents) {
    const organizationId = orgByVehicle.get(event.vehicleId)!;
    const orgSubs = subsByOrg.get(organizationId) ?? [];
    const matching = orgSubs.filter((sub) => filterMatches(sub.eventTypeFilters, event.type));
    if (matching.length === 0) continue;

    const payload = buildPayload(event, organizationId);
    for (const sub of matching) planned.push({ sub, event, payload });
  }

  if (planned.length === 0) return [];

  // One statement, and RETURNING gives back only the rows it inserted: a
  // delivery already queued for this (subscription, event) is skipped by the
  // unique key. nextRetryAt = now so the sweeper picks a row up if this process
  // dies before its immediate attempt (a NULL would never be due).
  const now = new Date();
  const created = await prisma.webhookDelivery.createManyAndReturn({
    data: planned.map((p) => ({
      organizationId: p.sub.organizationId,
      subscriptionId: p.sub.id,
      ...(p.event.source === 'activity'
        ? { activityId: p.event.id }
        : { eventId: p.event.id, eventOccurredAt: p.event.timestamp }),
      status: 'PENDING' as const,
      attemptCount: 0,
      nextRetryAt: now,
    })),
    skipDuplicates: true,
    select: { id: true, subscriptionId: true, eventId: true, activityId: true },
  });
  const idByKey = new Map(
    created.map((d) => [`${d.subscriptionId}::${d.eventId ?? d.activityId}`, d.id])
  );
  return planned.flatMap((p) => {
    const deliveryId = idByKey.get(`${p.sub.id}::${p.event.id}`);
    return deliveryId ? [{ deliveryId, sub: toDeliverable(p.sub), payload: p.payload }] : [];
  });
}

/** Fire-and-forget first attempt for rows the outbox just wrote; failures schedule a retry. */
export function attemptQueuedDeliveries(
  dispatcher: WebhookDispatcher,
  queued: QueuedDelivery[]
): void {
  for (const q of queued) void dispatcher.attemptDelivery(q.deliveryId, q.sub, q.payload, 0);
}

/**
 * Enqueue and attempt in one go, for callers outside the event transaction.
 * Best-effort: never throws into the caller.
 */
export async function dispatchWebhooksForEvents(
  prisma: PrismaClient,
  log: FastifyBaseLogger,
  dispatcher: WebhookDispatcher,
  events: DispatchableEvent[]
): Promise<void> {
  try {
    attemptQueuedDeliveries(dispatcher, await enqueueWebhookDeliveries(prisma, events));
  } catch (error) {
    log.warn({ error, events: events.length }, 'Failed to enqueue webhook deliveries');
  }
}
