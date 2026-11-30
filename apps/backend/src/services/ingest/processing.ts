/**
 * The webhook pipeline, split by stage: events fan-out lives in
 * processing.events.ts, the full ingest pipeline in processing.pipeline.ts.
 * Importers (the route, the buffer worker, the tests) keep importing from
 * here, so a stage move never becomes a hundred-file rename.
 */
export {
  processEvents,
  processSingleMessage,
} from './processing.events.js';
// Re-exported because callers and tests have always imported it from here.
export { type DeviceIndex, normalizeMessages } from './processing.normalize.js';
export type { WebhookPipelineResult } from './processing.pipeline.js';
export { runWebhookPipeline } from './processing.pipeline.js';
