import type { FastifyInstance } from 'fastify';
import type { Event } from '../../types/index.js';
import { AlertPipeline } from '../alerts/AlertPipeline.js';
import { recordDetectedMaintenance } from '../maintenance/detected.js';
import { NotificationService } from '../notifications/NotificationService.js';
import {
  attemptQueuedDeliveries,
  dispatchWebhooksForEvents,
  type QueuedDelivery,
} from '../webhooks/dispatch.js';

/**
 * A stored event, or a trip that has closed (`source: 'activity'`, id of the
 * activity). Notifications and detected maintenance are about events; alerts and
 * webhooks are told about both.
 */
export type SavedOccurrence = Omit<Event, 'lat' | 'lon' | 'id'> & {
  id: string;
  lat?: number | null;
  lon?: number | null;
  source?: 'event' | 'activity';
};

export async function dispatchSavedEvents(
  fastify: FastifyInstance,
  occurrences: SavedOccurrence[],
  /** Deliveries already written with the events; absent when the caller wrote none. */
  queued?: QueuedDelivery[]
): Promise<void> {
  const newEvents = occurrences.filter((e) => e.source !== 'activity');
  try {
    const notificationService = new NotificationService({
      prisma: fastify.prisma,
      cache: fastify.cache,
    });
    const outcome = await notificationService.generateNotificationsForEvents(
      newEvents.map((e) => ({
        id: e.id,
        vehicleId: e.vehicleId,
        type: e.type,
        timestamp: e.timestamp,
        data: e.data as Record<string, unknown>,
      }))
    );
    if (outcome.created > 0) {
      fastify.log.debug({ count: outcome.created }, 'Generated notifications for events');
    }

    // Email leaves the hot path: a mail server that is slow or down must not
    // hold up telemetry ingestion, and the in-app notification is already
    // written either way. Absent SMTP configuration, `mailer` is undefined and
    // nothing is attempted.
    if (fastify.mailer && outcome.mail.length > 0) {
      void fastify.mailer.send(outcome.mail).catch((error: unknown) => {
        fastify.log.warn({ err: error }, 'Failed to send notification email');
      });
    }
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to generate notifications for events');
  }

  // Alerts, which are a different question from notifications: the fleet's own
  // rules decide what counts as an incident, and the deliveries record whether
  // anybody was actually told. Best-effort and non-blocking for the same reason
  // the webhook dispatch below is — telemetry ingestion must not wait on it.
  try {
    const result = await new AlertPipeline(fastify).process(
      occurrences.map((e) => ({
        id: e.id,
        source: e.source,
        vehicleId: e.vehicleId,
        type: e.type,
        timestamp: e.timestamp,
        lat: e.lat,
        lon: e.lon,
        data: e.data as Record<string, unknown>,
      }))
    );
    if (result.raised > 0 || result.suppressed > 0) {
      fastify.log.debug(result, 'Alert rules evaluated');
    }
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to evaluate alert rules for events');
  }

  // A Maintenance-domain event is a problem to look at, which the journal keeps
  // as a detected record. Best-effort like the alerts above.
  try {
    const written = await recordDetectedMaintenance(
      fastify.prisma,
      newEvents.map((e) => ({
        id: e.id,
        vehicleId: e.vehicleId,
        timestamp: e.timestamp,
        lat: e.lat,
        lon: e.lon,
        data: e.data as Record<string, unknown>,
      }))
    );
    if (written > 0) fastify.log.debug({ written }, 'Maintenance records detected');
  } catch (error) {
    fastify.log.warn({ err: error }, 'Failed to record detected maintenance');
  }

  // Outbound (customer-facing) webhook dispatch. Runs AFTER the commit so it
  // fires regardless of caller, and is strictly best-effort: it is NOT awaited
  // (must not add latency to / block the hot ingestion path) and a webhook
  // failure must NEVER bubble into ingestion. The fire-and-forget promise is
  // guarded so a rejection can't surface as an unhandled rejection; deliveries
  // are still created + attempted, and the sweeper recovers any lost in-flight
  // attempts (delivery rows are written with nextRetryAt = now).
  if (fastify.webhookDispatcher && queued) {
    attemptQueuedDeliveries(fastify.webhookDispatcher, queued);
  } else if (fastify.webhookDispatcher) {
    const dispatchable = occurrences.map((e) => ({
      id: e.id,
      source: e.source,
      vehicleId: e.vehicleId,
      type: e.type,
      timestamp: e.timestamp,
      data: (e.data ?? {}) as Record<string, unknown>,
    }));
    void dispatchWebhooksForEvents(
      fastify.prisma,
      fastify.log,
      fastify.webhookDispatcher,
      dispatchable
    ).catch((error) => {
      fastify.log.warn({ err: error }, 'Failed to dispatch outbound webhooks for events');
    });
  }
}
