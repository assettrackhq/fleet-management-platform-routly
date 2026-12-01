---
title: "Telemetry ingestion and data flow"
description: "The path of a tracker message from a gateway webhook to stored points, trips, events and alerts."
sidebar_position: 3
---

# Telemetry ingestion and data flow

## One message, end to end

1. The gateway posts a batch to `POST /webhook/:provider` (`routes/webhook/index.ts`). Unknown provider ids answer 404; unparseable bodies answer 400.
2. The provider's `verifyAuth` checks the request: HMAC signature or shared secret. An unconfigured provider rejects instead of accepting.
3. `parsePayload` splits the body into `RawMessage` envelopes.
4. With `WEBHOOK_BUFFER_ENABLED=true`, the route pushes the raw batch onto a Redis Stream and answers 202 with `queued` and `messageId`. Otherwise it runs the pipeline synchronously and answers 200 with `processed`, `stored`, `skipped`, `events` and `errors`.
5. `runWebhookPipeline` (`processing.ts`) normalises each message to `NormalizedMessage` (`processing.normalize.ts`), resolves the driver from device keys (`processing.drivers.ts`) and the analysis profiles for the batch (`processing.profiles.ts`).
6. Every point is stored; nothing is thinned at ingest. Storage is idempotent, so a redelivered batch changes nothing.
7. Points are stored through the telemetry service, calculators run (`services/calculators/pipeline.ts`), configurable events are evaluated (`dynamicEvents.ts`), alerts go out, and the ingest-health timestamp updates.

```text
gateway -> verifyAuth -> parsePayload -> [buffer 202 | pipeline 200]
  -> normalise -> store -> calculators -> events -> alerts
```

## Synchronous and buffered modes

The default is synchronous. With `WEBHOOK_BUFFER_ENABLED=true` the route answers 202 and a worker drains the stream. Backpressure: at `WEBHOOK_BUFFER_MAX_STREAM_LENGTH` (default 100000) unprocessed entries the route answers 503. A value of 0 disables both the cap and the trim.

## The worker

One consumer group (`WEBHOOK_BUFFER_GROUP`, default `webhook-workers`) with a single-worker lock (`WEBHOOK_BUFFER_LOCK_KEY`, TTL `WEBHOOK_BUFFER_LOCK_TTL_MS` default 15000). Batch size `WEBHOOK_BUFFER_READ_BATCH` (default 128), block time `WEBHOOK_BUFFER_BLOCK_MS` (default 5000), idle entries reclaimed after `WEBHOOK_BUFFER_RECLAIM_MIN_IDLE_MS` (default 60000). Entries are ordered per vehicle (`orderEntriesForProcessing`). A storage failure is not acknowledged, so the entry is redelivered.

## What is stored from a message

The canonical mapping is `plugins/telemetry/messageRow.ts`: typed channels plus the open `sensors` map. Speed, satellites and GSM signal are clamped to their ClickHouse column widths, because a refused insert fails the whole batch and the provider redelivers it forever. Raw field and value logging is opt-in via `LOG_RAW_FIELDS` and `LOG_RAW_VALUES`.

## Delivery guarantees

At-least-once from the provider. ClickHouse drops a retried batch at insert (each insert carries an `insert_deduplication_token`, a hash of the batch, and the table keeps the last 1000 tokens), and `ReplacingMergeTree` keyed on (`ident`, `timestamp`) collapses the rest at merge; Postgres uses `@@id([ident, timestamp])` with `ON CONFLICT DO NOTHING`. Redelivered batches do not duplicate points; event dedupe and stable event ids keep trips and events from doubling.

## Derived data

Computed at ingest and kept in Postgres: trips, events, `Activity` interval rows and accumulators. Computed on demand from raw rows: fuel aggregation. Raw retention therefore bounds the fuel periods: the 30- and 90-day fuel views need 90 days of points.

## Retention of raw points

Raw points are kept 90 days. `deploy/docker/clickhouse/migrations/0001_baseline.sql` sets `TTL toDateTime(timestamp) + INTERVAL 90 DAY`, and the Postgres `Telemetry` rule in `services/retention.ts` uses the same 90-day window. Note: a comment in `services/calculators/engine/counters.ts` still says raw telemetry is on a seven-day TTL. That comment is stale; the TTL the database enforces is 90 days.

## Freshness and monitoring

`/health/ingest` reports `ok`, `stale` or `unknown` and answers 503 after `INGEST_STALE_AFTER_SECONDS` (default 900) of silence. The timestamp lives in Redis under `ingest:last-message-at`, so it survives a backend restart. Counters come from `plugins/metrics.ts`. See [Monitoring and health](../self-hosting/monitoring.md).

## Replaying and backfilling

`ops:replay-telemetry` replays a `.jsonl` slice, and `routes/admin/intervals.ts` exposes a `POST` backfill for intervals.

## Source files

- `apps/backend/src/routes/webhook/` (auth, parsing, reply), `apps/backend/src/services/ingest/` (the pipeline), `apps/backend/src/services/webhookWorker.ts`
- `apps/backend/src/plugins/webhookBuffer/`, `apps/backend/src/services/webhookBuffer/`
- `apps/backend/src/services/telemetry-providers/`, [`fleet-telematics-engine/src/ingest/normalizer/`](https://github.com/assettrackhq/fleet-telematics-engine/tree/main/packages/fleet-telematics-engine/src/ingest/normalizer)
- [`fleet-telematics-engine/src/store/messageRow.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/store/messageRow.ts)
- [`fleet-telematics-engine/src/analytics/calculators/pipeline.ts`](https://github.com/assettrackhq/fleet-telematics-engine/blob/main/packages/fleet-telematics-engine/src/analytics/calculators/pipeline.ts), `apps/backend/src/plugins/ingestHealth.ts`
- `deploy/docker/clickhouse/migrations/0001_baseline.sql`

## Related

- [Telemetry providers](./telemetry-providers.md)
- [Storage](./storage.md)
- [The interval engine](../concepts/interval-engine.md)
- [Ingest webhooks](../api/ingest-webhooks.md)
- [Monitoring and health](../self-hosting/monitoring.md)
