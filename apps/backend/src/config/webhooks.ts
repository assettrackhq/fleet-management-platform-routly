import {
  bufferInteger,
  exactTrue,
  integer,
  numeric,
  orDefault,
  raw,
  unlessFalse,
} from './parsers.js';

export const webhooksSchema = {
  WEBHOOK_TIMEOUT_MS: numeric(10_000).describe(
    'Timeout per webhook delivery attempt. Default 10_000; Number conversion with nonfinite-input fallback.'
  ),
  WEBHOOK_ALLOW_PRIVATE_TARGETS: exactTrue.describe(
    'Disables the SSRF guard for webhook targets. Only for trusted networks. Only the exact string true enables it; default false.'
  ),
  WEBHOOK_BACKOFF_CAP_MINUTES: numeric(60).describe(
    'Ceiling for webhook retry backoff. Default 60; Number conversion with nonfinite-input fallback.'
  ),
  WEBHOOK_BUFFER_BLOCK_MS: bufferInteger(5000, 100).describe(
    'How long the buffer worker blocks waiting for stream entries. parseInt base 10; below 100 or NaN falls back to 5000.'
  ),
  WEBHOOK_BUFFER_CONSUMER: raw.describe(
    'Consumer name the buffer worker takes the lock under. Default: hostname:pid; empty uses default.'
  ),
  WEBHOOK_BUFFER_ENABLED: exactTrue.describe(
    'Decouples webhook receipt from processing through a Redis stream. Only the exact string true enables it; default false.'
  ),
  WEBHOOK_BUFFER_GROUP: orDefault('webhook-workers').describe(
    'Redis consumer group for the buffer.'
  ),
  WEBHOOK_BUFFER_LOCK_KEY: orDefault('webhook:worker:lock').describe(
    'Lock key for the single buffer worker.'
  ),
  WEBHOOK_BUFFER_LOCK_TTL_MS: bufferInteger(15000, 1000).describe(
    'Time to live of the buffer worker lock. parseInt base 10; below 1000 or NaN falls back to 15000.'
  ),
  WEBHOOK_BUFFER_MAX_STREAM_LENGTH: bufferInteger(100000, 0).describe(
    'Stream cap, and the backlog threshold at which receipt answers `503`. parseInt base 10; below 0 or NaN falls back to 100000.'
  ),
  WEBHOOK_BUFFER_READ_BATCH: bufferInteger(128, 1).describe(
    'Entries the buffer worker drains per read. parseInt base 10; below 1 or NaN falls back to 128.'
  ),
  WEBHOOK_BUFFER_RECLAIM_MIN_IDLE_MS: bufferInteger(60000, 0).describe(
    'Idle time after which pending buffer entries are reclaimed. parseInt base 10; below 0 or NaN falls back to 60000.'
  ),
  WEBHOOK_BUFFER_STREAM: orDefault('webhook:messages').describe(
    'Redis stream key for buffered webhooks.'
  ),
  WEBHOOK_MAX_ATTEMPTS: numeric(6).describe(
    'Delivery attempts before a webhook goes to the dead letter. Default 6; Number conversion with nonfinite-input fallback.'
  ),
  WEBHOOK_RATE_LIMIT_MAX: integer(1000).describe(
    'Request cap for webhook endpoints per window. Default 1000; preserves numeric-prefix parsing; invalid input fails validation.'
  ),
  WEBHOOK_SWEEPER_ENABLED: unlessFalse.describe(
    'Background sweeper retries pending webhook deliveries. Only the exact string false disables it; default true (environment gates still apply).'
  ),
  WEBHOOK_SWEEP_BATCH_SIZE: numeric(50).describe(
    'Deliveries the sweeper takes per pass. Default 50; Number conversion with nonfinite-input fallback.'
  ),
  WEBHOOK_SWEEP_INTERVAL_MS: numeric(30_000).describe(
    'Gap between sweeper passes. Default 30_000; Number conversion with nonfinite-input fallback.'
  ),
};
