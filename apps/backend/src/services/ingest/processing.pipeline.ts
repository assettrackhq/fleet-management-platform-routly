import type { FastifyInstance } from 'fastify';
import type { RawMessage, TelemetryProvider } from '../telemetry-providers/types.js';
import { type InstalledDevice, runInBatch, type VehicleFacts } from './batchContext.js';
import type { DeviceIndex, DeviceIndexEntry } from './deviceIndex.js';
import { getDeviceIndex, saveEvents, syncVehicleIdents } from './index.js';
import { processEvents } from './processing.events.js';
import { announceFleetUpdates } from './processing.fleetUpdates.js';
import { normalizeMessages } from './processing.normalize.js';

/** Counts returned by the shared webhook pipeline (drive the HTTP response). */
export interface WebhookPipelineResult {
  processed: number;
  /**
   * How many of `processed` came from a device with no vehicle. Those are
   * stored and nothing else: no calculator runs, so they produce no trips and
   * no events. Reported separately because `processed` counts them.
   */
  unmatched: number;
  stored: number;
  events: number;
  errors: number;
  storageErrors: number;
}

/**
 * The full webhook processing pipeline, factored out of the HTTP route so the
 * synchronous path AND the ingestion-buffer worker run the EXACT same logic:
 *   getDeviceIndex -> normalizeMessages -> syncVehicleIdents ->
 *   telemetry.insertBatch -> processEvents -> saveEvents (+ metrics/logging).
 *
 * `messages` are the raw provider messages already parsed by the provider.
 * This function does NOT do auth or payload parsing — that stays in the route's
 * fast path. Behavior is identical to the previous inline implementation.
 */
export async function runWebhookPipeline(
  fastify: FastifyInstance,
  provider: TelemetryProvider,
  messages: RawMessage[]
): Promise<WebhookPipelineResult> {
  const deviceIndex = await getDeviceIndex(fastify);
  const known = new Map<string, VehicleFacts>();
  for (const entry of deviceIndex.byIdent.values()) {
    if (entry.vehicle) known.set(entry.vehicleId, factsOf(entry));
  }
  for (const entry of deviceIndex.byDeviceId.values()) {
    if (entry.vehicle) known.set(entry.vehicleId, factsOf(entry));
  }
  const installed = new Map<string, InstalledDevice>();
  for (const entry of [...deviceIndex.byIdent.values(), ...deviceIndex.byDeviceId.values()]) {
    if (entry.installed) {
      installed.set(entry.vehicleId, {
        deviceId: entry.installed.deviceId,
        since: new Date(entry.installed.since),
      });
    }
  }
  return runInBatch(known.values(), installed, () =>
    // The calculators write their state at several points; the durable copy
    // is one statement when the batch is done.
    fastify.stateManager.batchDurableWrites(() =>
      runBatch(fastify, provider, messages, deviceIndex, Date.now())
    )
  );
}

function factsOf(entry: DeviceIndexEntry): VehicleFacts {
  return { id: entry.vehicleId, organizationId: entry.organizationId, ...entry.vehicle! };
}

async function runBatch(
  fastify: FastifyInstance,
  provider: TelemetryProvider,
  messages: RawMessage[],
  deviceIndex: DeviceIndex,
  startTime: number
): Promise<WebhookPipelineResult> {
  const providerId = provider.id;

  const { normalizedMessages, messageContexts, deviceKeys, errorCount, unmatchedCount } =
    normalizeMessages(fastify, messages, deviceIndex, provider);

  // Auto-sync ident for vehicles that have providerDeviceId but no ident
  const syncedIdents = await syncVehicleIdents(fastify, deviceIndex, normalizedMessages);
  if (syncedIdents > 0) {
    fastify.log.info({ count: syncedIdents }, 'Auto-synced vehicle idents from telemetry');
  }

  let storageErrors = 0;
  let storedCount = normalizedMessages.length;
  let eventsSaved = 0;

  // Every point is stored. A redelivered batch is dropped by the store itself,
  // by content, so no replica's memory decides what is kept.
  if (normalizedMessages.length > 0) {
    try {
      await fastify.telemetry.insertBatch(normalizedMessages);
    } catch (error) {
      storageErrors += 1;
      storedCount = 0;
      if (fastify.metrics) fastify.metrics.incWebhookErrors('storage');
      fastify.log.error({ err: error }, 'Failed to insert telemetry batch');
    }
  }

  const { calculatorEvents, dynamicEvents, processingErrors } = await processEvents(
    fastify,
    messageContexts,
    deviceKeys
  );

  const allEvents = [...calculatorEvents, ...dynamicEvents];
  if (allEvents.length > 0) {
    try {
      await saveEvents(fastify, allEvents);
      eventsSaved = allEvents.length;
      fastify.log.info(
        { calculator: calculatorEvents.length, dynamic: dynamicEvents.length },
        'Saved events'
      );
    } catch (error) {
      storageErrors += 1;
      eventsSaved = 0;
      if (fastify.metrics) fastify.metrics.incWebhookErrors('storage');
      fastify.log.error({ err: error }, 'Failed to save events');
    }
  }

  announceFleetUpdates(fastify, normalizedMessages, messageContexts, storedCount);

  const processingTime = Date.now() - startTime;
  const totalErrors = errorCount + processingErrors + storageErrors;

  if (fastify.metrics) {
    fastify.metrics.incWebhookMessages(normalizedMessages.length);
    // Record the count actually persisted (0 when insertBatch threw) so the
    // metric stays consistent with the response `storedCount`.
    fastify.metrics.incWebhookStored(storedCount);
    if (calculatorEvents.length > 0)
      fastify.metrics.incWebhookEvents('calculator', calculatorEvents.length);
    if (dynamicEvents.length > 0) fastify.metrics.incWebhookEvents('dynamic', dynamicEvents.length);
    fastify.metrics.observeWebhookDuration(processingTime);
    if (unmatchedCount > 0) fastify.metrics.incWebhookUnmatched(unmatchedCount);
    if (errorCount > 0) fastify.metrics.incWebhookErrors('normalization');
    if (processingErrors > 0) fastify.metrics.incWebhookErrors('processing');
  }

  // Heartbeat for the ingest-silence alert. Deliberately keyed on what was
  // actually persisted: a webhook that arrives and stores nothing is an outage
  // too, and counting it as a heartbeat would hide exactly that.
  if (fastify.ingestHealth) await fastify.ingestHealth.record(storedCount);

  fastify.log.info(
    {
      processed: normalizedMessages.length,
      // Counted inside `processed`, because it was normalized and stored — but
      // no calculator ran on it. The gap between the two is the point.
      unmatched: unmatchedCount,
      stored: storedCount,
      events: eventsSaved,
      errors: totalErrors,
      processingTime,
      provider: providerId,
    },
    'Webhook processed'
  );

  return {
    processed: normalizedMessages.length,
    unmatched: unmatchedCount,
    stored: storedCount,
    events: eventsSaved,
    errors: totalErrors,
    storageErrors,
  };
}
