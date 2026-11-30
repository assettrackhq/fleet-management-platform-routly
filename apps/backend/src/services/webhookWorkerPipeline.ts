import type { FastifyInstance } from 'fastify';
import type { WebhookPipelineResult } from './ingest/processing.js';
import type { RawMessage, TelemetryProvider } from './telemetry-providers/types.js';

/**
 * Pipeline runner signature. Defaults to the shared runWebhookPipeline; tests
 * inject a fake so worker ordering/idempotency can be asserted without Redis,
 * ClickHouse, or the real calculators.
 */
export type PipelineRunner = (
  fastify: FastifyInstance,
  provider: TelemetryProvider,
  messages: RawMessage[]
) => Promise<WebhookPipelineResult | undefined>;

/**
 * Storage-layer failures must not be ACKed: the batch has to stay pending for
 * redelivery instead of being silently dropped.
 *
 * The seam is typed rather than probed. Taking `unknown` and reading
 * `storageErrors` off it defensively would let a pipeline that stopped
 * reporting the field read as success and ACK away a ClickHouse outage.
 * Only a test double returning nothing is allowed to say nothing, and the
 * real result carries the count or fails to compile.
 */
export function isStorageFailure(
  result: WebhookPipelineResult | undefined
): result is WebhookPipelineResult {
  return result !== undefined && result.storageErrors > 0;
}
