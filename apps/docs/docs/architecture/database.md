---
title: "Database design"
description: "The target design for Postgres, ClickHouse and Redis: conventions, the model per domain, telemetry layout, and the performance rules every query follows."
sidebar_position: 12
---

# Database design

This is the target design for the redesign tracked in the database epic. Routly has no production users yet, so the redesign does not migrate data: the 70 migrations are replaced by one baseline, ClickHouse is recreated, and the demo and dev databases are reseeded. [Storage](./storage.md) describes what exists today; it is rewritten as each part lands.

## What is wrong today

- **One fact, several tables.** A trip was stored three times (`TripMetadata`, an `Activity` of type `trip`, and a `TRIP_END` event); it is now one `Activity` plus its `TripDetail`. A geofence crossing is stored twice (`GeofenceEvent` and a `GEOFENCE_*` event). A tracker exists as both `Device` and `PartnerDevice`. The vehicle's driver lives in both `Vehicle.driverId` and the open `DriverAssignment`.
- **Tenant rows without a tenant.** `Event`, `Activity`, `TripMetadata`, `TripExpense`, `GeofenceEvent`, `DiagnosticCode`, `VehicleAccumulator`, `DriverAssignment`, `Notification`, `AlertDelivery` and `WebhookDelivery` reach their organisation only through a join, so every org-scoped list joins `Vehicle` first.
- **No device history.** Telemetry is keyed by tracker ident, and the vehicle-to-ident link is only the current one. After a device swap, old trips draw the new device's track.
- **Hot paths that read too much.** One ingest batch runs 35–45 queries; `vehicle.findMany(id IN …)` runs about six times; analysis profiles are read for every tenant, uncached, three times. The vehicle list reads raw telemetry twice for its stats, and `latest_positions` is read with `FINAL` and lacks half its columns.
- **Data in the wrong shape.** Hot filters go through JSON (`Event.data->>'eventTypeId'`, `Activity.metrics`). Rule targets are `String[]` without foreign keys. Fourteen `notify*` columns encode one matrix. Settings carry the organisation inside the key string. Job files sit in Postgres as `bytea`.
- **State that only looks durable.** Calculator state (open trips, open stops) lives only in Redis with a 36-hour TTL. The stationary-point thinning in `TelemetryDeduplicator` is per process, so two replicas or a restart store different points.

## Conventions (Postgres)

| Rule | Detail |
|---|---|
| Names | Tables and columns are `snake_case` through `@@map` / `@map`. Prisma model and field names stay camelCase and singular. |
| Ids | `uuid` columns, `@default(uuid(7))`. Time-ordered, so B-tree inserts stay at the right edge. Better Auth is configured to use the same generator. No cuid, no content-hash ids. |
| Idempotency | A natural unique key, never an id derived from content. Example: `event (vehicle_id, kind, occurred_at, dedupe_key)`. |
| Tenancy | Every tenant table has `organization_id uuid NOT NULL`. Indexes for lists lead with it. Children reference parents by `(organization_id, id)` composite foreign keys, so a row cannot point into another tenant. |
| Time | `timestamptz(3)`. Intervals are `began_at` / `ended_at`; an open interval has `ended_at IS NULL`. |
| Units | SI in the column name: `distance_m`, `duration_s`, `fuel_l`, `speed_kmh`. Money is `numeric(12,2)` plus `currency char(3)`. |
| Optional values | `NULL` means unknown. No `DEFAULT 0` on measurements. |
| Soft delete | `archived_at timestamptz` instead of `isActive`; live-row indexes are partial, `WHERE archived_at IS NULL`. |
| JSON | `jsonb` only for payloads nobody filters or sorts on. A field used in `WHERE`, `ORDER BY` or a report is a column. |
| Lists | Lists that can grow without bound use keyset pagination on `(sort_key, id)`. They return `nextCursor`, not a total. Small reference lists (groups, users) keep offset pagination. |
| Constraints | The database enforces an invariant when it can, through `CHECK`, `UNIQUE`, partial unique indexes or `EXCLUDE`. Constraints Prisma cannot express live in the baseline SQL and are listed in a comment on the model. |
| Extensions | `pg_trgm` for search, `btree_gist` for exclusion constraints. |

Row-level security is not used. Isolation stays in the application (`requireOrganizationId`, `vehicleScope`) and is pinned by `orgScoping.test.ts`. The ceiling is that a raw query that forgets the filter leaks data. The upgrade path is RLS keyed on a `SET LOCAL app.organization_id`, which the composite keys above make straightforward.

## The model per domain

### Tenancy and identity

`organization`, `partner` (a tree by `parent_id`), `partner_credential`, `partner_channel`. Better Auth owns `user`, `session`, `account` and `verification`. Membership and roles do not change.

`org_setting (organization_id, key, value jsonb)` has a composite primary key and replaces `Setting` with org-prefixed keys. Global settings move to `system_setting (key, value)`.

`notification_preference (user_id, category, in_app, email)` has a primary key on `(user_id, category)` and replaces the fourteen `notify*` columns. Dashboard and table layouts stay as `jsonb` on `user_preference`.

### Fleet

- `vehicle`, `driver`, `vehicle_group`.
- `geofence_vehicle` is an explicit join table with its own `organization_id`. A vehicle has one group (`vehicle.group_id`), so there is no `vehicle_group_member`; rule scopes are `event_action_vehicle`, `event_action_group` and `event_action_geofence`.
- `vehicle.custom_fields` stays `jsonb`, with a GIN `jsonb_path_ops` index for equality filters.
- Search uses trigram GIN indexes on `vehicle(name)`, `vehicle(plate)` and on every `driver` column the search box matches (name, phone, email, licence number, driver key). Prisma `contains` with `mode: "insensitive"` is `ILIKE '%x%'`, which these serve; one unindexed column in the `OR` would send the whole filter to a sequential scan.

### Devices and assignment history

`device` is the one table for trackers. It replaces `Device` and `PartnerDevice`:

- `ident` is globally unique;
- `partner_id` is set for pool devices;
- `organization_id` is set once allocated;
- a `CHECK` requires at least one owner.

`device_assignment (organization_id, device_id, vehicle_id, began_at, ended_at)` records which tracker fed which vehicle when. Two exclusion constraints make overlaps impossible:

- `EXCLUDE USING gist (device_id WITH =, tstzrange(began_at, ended_at) WITH &&)`;
- the same on `vehicle_id`.

`driver_assignment` takes the same shape: `began_at`/`ended_at`, one `EXCLUDE` on `vehicle_id` and one on `driver_id`. `vehicle.driver_id` and `vehicle.allocated_at` are removed; the current driver or device is the open assignment. Static default drivers are gone with the column (#489).

Telemetry stays keyed by ident. Every vehicle-scoped telemetry read, including trip tracks, first resolves `(ident, from, to)` segments from `device_assignment` and then queries the store per segment. One helper does this, `resolveIdentWindows(vehicleId, from, to)`. A device swap never rewrites history. The same windows drive the day stats on the vehicle list and detail, the fuel overview, quality and timeseries, trip and fuel recalculation, and the interval backfill: each queries every tracker over its own segment and merges (`services/devices/windowedStats.ts`, #537).

### Intervals: trips, stops, idling

`activity` is the only interval table:

- `(organization_id, vehicle_id, device_id, kind, began_at, ended_at)`;
- calculator facts as columns: `distance_m`, `duration_s`, `max_speed_kmh`, `start_lat/lon`, `end_lat/lon`, `fuel_used_l`;
- everything else in `metrics jsonb`.

Status (#488): the columns, `trip_detail` and the trip rows' ids are in place, and every reader (logbook, exports, reports, fuel, maintenance, geocoding, records, eco rollups) reads `activity` + `trip_detail`; `TripMetadata` is removed. `TripCalculator` is the only trip detector (the engine's `trip` builtin is removed, and `trip` stays a reserved slug), and `services/trip-detection/tripActivity.ts` is the only writer of trip rows. The activity has the trip's id, so the two are never matched by time. The eco score and breakdown go in `activity.metrics`. No `TRIP_START`/`TRIP_END` event rows are stored: the calculators still emit them in memory (the eco score is built from them), `saveEvents` drops them and writes the activity. `alert` and `webhook_delivery` name their source in `event_id` or `activity_id` (a CHECK says exactly one is set), and `webhook_delivery` has unique `(subscription_id, event_id)` and `(subscription_id, activity_id)` keys. A trip's alert and webhook fire when the trip closes, with `TRIP_END` as the trigger name; `TRIP_START` no longer fires, because the trip is only known once it has qualified and ended. The `avgSpeed` sort key left the trips API because the value is no longer stored. The trip's driver stays `activity.driver_id` (every kind has one, with the tenant-scoped key) instead of a second column on `trip_detail`; `device_id` arrives with the device and assignment issue.

The calculators own it. User-editable trip data lives in the 1:1 `trip_detail (activity_id PK, purpose, trip_type, driver_id, notes, start_address, end_address)`. `trip_expense` references `activity_id`. `TripMetadata` and the `TRIP_END` event disappear.

Activity rows are updated while open, are referenced by expenses, and number in the millions rather than billions, so the table is not partitioned. Its indexes:

| Index | Purpose |
|---|---|
| `(organization_id, kind, began_at DESC, id DESC)`, and `(organization_id, kind, X, id)` for `ended_at`, `distance_m`, `duration_s`, `max_speed_kmh` | Trip list, one per sortable column |
| `(vehicle_id, kind, began_at DESC)` | Vehicle timeline |
| `(vehicle_id, kind) WHERE ended_at IS NULL` | Open interval |
| unique `(vehicle_id, kind, began_at)` | Idempotency |

### Events, alerts, notifications

`event` is the one point-in-time fact table, and geofence crossings are events.

- **Columns:**
  - `organization_id`, `vehicle_id`, `device_id`, `kind`, `occurred_at`;
  - `event_type_id`, as a column rather than a JSON path;
  - `geofence_id`;
  - `value`, holding the numeric magnitude such as fuel litres or speed;
  - `lat/lon`;
  - `data jsonb` for the rest.
- **Partitioning:** by month on `occurred_at`, so the unique key is `(vehicle_id, kind, occurred_at, dedupe_key)`.
- **Indexes:** `(organization_id, occurred_at DESC)`, `(vehicle_id, occurred_at DESC)` and `(organization_id, event_type_id, occurred_at DESC)`.
- **Dropped:** `webhookDispatched` is removed and `GeofenceEvent` is dropped.

Each of `alert`, `notification`, `alert_delivery` and `webhook_delivery` carries `organization_id`.

- **Event references:** each stores `event_id` together with `event_occurred_at`, without a foreign key into the partitioned table. Retention removes the alert side first.
- **Alerts:** `alert.dedupe_key` stays unique.
- **Webhook deliveries:**
  - `webhook_delivery` has a unique `(subscription_id, event_id)`;
  - it is written in the same transaction as the event (an outbox);
  - the sweeper claims batches with `FOR UPDATE SKIP LOCKED`.

`event_action` targets move to `event_action_vehicle`, `event_action_group` and `event_action_geofence`, which have real foreign keys and replace the three `String[]` columns.

### Maintenance, expenses, jobs, reports

These keep their shape and gain `organization_id` where it is missing.

Binary content moves to object storage, the way `maintenance_attachment` already works:

- `job.file` becomes `job.storage_key`, under `org/<org>/jobs/<job id><ext>`. The runner writes the object before the row says the job succeeded, the download streams it, and the sweeper removes it with the expired row.
- `report_run.result` becomes `result_storage_key` (gzip JSON, `org/<org>/reports/<run id>.json.gz`) plus a small `summary jsonb` (`type`, `rowCount`, `generatedAt`). Expiry removes the object and clears the key; the run, its summary and its deliveries stay.

No `bytea` column remains in the schema.

### Append-only tables

`event`, `audit_log`, `notification` and the Postgres `telemetry` are range-partitioned by time: monthly, and daily for telemetry.

- Partitions live in a separate schema, `part`, which Prisma does not introspect, so `migrate diff` stays clean.
- A scheduled job (`services/retention`) creates partitions two periods ahead.
- Retention becomes `DROP TABLE` of whole expired partitions instead of a `DELETE`.

## Telemetry in ClickHouse

The schema lives in numbered migrations under `deploy/docker/clickhouse/migrations/`, applied by `ch:migrate`. `init.sql` and `init-dev.sql` are deleted. The dev TTL is a migration parameter, not a second file.

**`telemetry`** keeps `ReplacingMergeTree(ingested_at)`, `PARTITION BY toYYYYMMDD(timestamp)`, `ORDER BY (ident, timestamp)`, the codecs and the TTL that drops whole parts.

- `latitude`, `longitude`, `speed` and `course` stay non-null. Optional measurements become `Nullable`, so a missing fuel level is not zero.
- A `bloom_filter` skip index on `mapKeys(sensors)` lets sensor-series reads skip parts.
- Inserts pass `insert_deduplication_token` (a hash of the batch), and the table sets `non_replicated_deduplication_window`. A retried webhook batch is then dropped at insert time.
- Every point is stored, and `TelemetryDeduplicator` is removed. Thinning, where needed, happens at read time (`getTrackByIdent` already samples).

**`latest_position`** has every telemetry column. It is fed by a materialised view into `ReplacingMergeTree(timestamp) ORDER BY ident` and read as `argMax(…, timestamp) … GROUP BY ident`, never `FINAL`. It is the fallback; the hot copy is in Redis (below).

**`telemetry_hourly`** is an `AggregatingMergeTree` keyed by `(ident, hour)`. It is fed by a materialised view and holds:

- message count;
- min and max odometer;
- min and max of the tracker's engine-hours counter, `NULL` when the tracker reports none;
- the fuel level at the start and end of the hour, with the sum and count of fuel readings;
- max speed and the sum of speeds, for the average;
- the first and last timestamp.

It answers the vehicle-list stats, fleet health and fuel buckets without touching raw points. A local day in an organisation's time zone is a sum of hours, and a window is read in whole hours: an hour is in when any part of it is. The ceiling is offsets that are not whole hours (India, Nepal); the upgrade path is a 15-minute rollup. Hourly data is kept for two years, raw points for 90 days.

What the rollup does not hold is anything that needs two points at once, because a materialised view sees one insert block, a few seconds of points:

- **Refuels.** The litres burnt in a period are `max(0, opening - closing + refilled)`, one function in `fleet-telematics-analytics`. The store returns the opening and closing level; `services/fuel/consumption.ts` adds the volume of the `FUEL_FILL` events and is the only caller of that function. A day opens where the previous day closed and is floored at zero on its own, then devices are summed.
- **Time.** No count of points stands in for a duration, because sampling is uneven now that every point is stored. Engine hours are the tracker's own counter, and moving and driving time come from trips in Postgres, not from telemetry.

A retried batch is dropped at insert and, through `deduplicate_blocks_in_dependent_materialized_views`, by the view too. A redelivery in a different batch shape counts twice in the rollup until its raw rows merge; the rollup is not rebuilt from them.

All reads are bounded by time. The `getLatestPositionsByIdentBulk` fallback scans at most the last 7 days, and `getDeviceActivity` filters by ident in SQL instead of in JavaScript.

## Telemetry in Postgres

This is the small-install backend. It has the same contract and semantics:

- `telemetry` is partitioned daily, with primary key `(ident, timestamp)` per partition and nullable optional columns;
- `latest_position` is upserted per batch;
- `telemetry_hourly` is upserted per batch with `INSERT … ON CONFLICT DO UPDATE` and aggregate arithmetic.

The fuel formula is defined once, in `fleet-telematics-analytics`, and both backends use it. One contract test suite runs against both backends.

## Redis

Redis is a cache and a transport, never the only copy of data.

| Key | Role |
|---|---|
| `latest:{ident}` (hash) | Hot latest position, written by ingest in one pipeline per batch. The live map, vehicle list and offline/connectivity monitors read it first. |
| `device-index`, `profiles:{orgId}` | Ingest lookups. Writes that change them bump a version key. |
| `calc:{calculator}:{deviceKey}` | Read-through cache of calculator state. |
| Streams, pub/sub, locks, rate limit, idempotency | Unchanged. |

Calculator state is persisted in `calculator_state (device_key, calculator, state jsonb, updated_at)`. Each ingest batch writes it with one `INSERT … SELECT FROM unnest(…) ON CONFLICT DO UPDATE`, so a Redis flush loses nothing.

## Write and query rules

- **Ingest budget:**
  - At most 8 Postgres round trips per batch, regardless of batch size.
  - The batch context (devices, vehicles, assignments, profiles) loads once and is passed down.
  - A test asserts the count with a query-counting Prisma extension.
- **No Prisma calls in loops.**
  - Multi-row writes are one statement: `createMany`, or `INSERT … SELECT FROM unnest($1::uuid[], …) ON CONFLICT`.
  - This applies to accumulators, diagnostic codes, assignments, maintenance reminders, partner sync and webhook sweeps.
- **Every list query has an index that matches its filter and order.** A query added without one is a review finding. Indexes with no reader are removed.
- **Unbounded lists are keyset-paginated.** They take `limit` and an opaque `cursor` and answer `{ data, nextCursor }` (`nextCursor` is null on the last page), ordered on `(timestamp, id)` descending, with no total. `services/keyset.ts` reads `limit + 1` rows and cuts the page; the cursor codec is the timeline's. Lists still on offset pages are small reference lists (vehicles, drivers, groups, users, geofences). A list a user can sort keeps its sorts: the cursor carries `(sortKey, value, id)` (`keysetSortWhere`, `keysetSortOrderBy`, `keysetSortPage` over a `KeysetSort` descriptor), and every sortable column needs an index `(organization_id, column, id)`. A column that cannot have one (joined, on another table, nullable) leaves the sortable list, with the reason in the PR. Converted so far: notifications, alerts (`alert (organization_id, timestamp DESC, id DESC)`), the event journal (`event (organization_id, timestamp DESC, id DESC)`, `activity (organization_id, began_at DESC, id DESC)`; one fixed order, since the journal is a union over three tables and a column sort cannot span them), trips (sortable on `startTime`, `endTime`, `distance`, `duration`, `maxSpeed`, each with `activity (organization_id, type, column, id)`; the logbook's other columns are not sortable because they are joined, on `trip_detail` or nullable), webhook deliveries (`webhook_delivery (organization_id, subscription_id, created_at DESC, id DESC)`; one fixed order, newest first: the delivery log has no user-chosen sort, so no sort-aware cursor), the audit trail (`audit_log (organization_id, created_at DESC, id DESC)` and `(organization_id, action, created_at DESC, id DESC)`, parent-table indexes of the partitioned table; one fixed order, newest first, since the list never offered a sort; rows with a null `organization_id` are read as a second ordered scan on the same index and merged, because `OR` cannot be read in order from one), maintenance records (sortable on `performedAt`, `service`, `odometer`, `engineHours`, `performer` and `cost`, each with `maintenance_record (organization_id, column, id)`; the nullable ones list only the records that have a value; `vehicle` is not sortable because it is a name on the joined `vehicle` table, and a request for it is a 400; the journal shows no total).
- **Raw SQL stays in `repositories/`.** It uses `Prisma.sql` and the same column names the schema maps to.
- **Indexes follow the query, not the table.** A list is one user's or one organisation's, so its index leads with that key (`notification (user_id, created_at DESC)`; the event journal and fuel report filter on `event.organization_id`, not through the vehicle). Retention deletes by age across organisations, so the unpartitioned tables it prunes (`alert`, `webhook_delivery`, `device_command`) have an age-leading index, and the webhook sweeper's claim has `webhook_delivery (status, next_retry_at)`. `alert` and `notification` carry a partial `event_id` index for the lookup from an event. An index nothing reads is dropped (`alert (organization_id, dedupe_until)`, `alert_delivery (organization_id, status)`, `sensor_mapping (tracker_type)`). `db:explain --plans <query>` prints the full plans; a seq scan on a table of a few hundred rows is the planner's right answer.
- **Verification:** `apps/backend/scripts/db-perf-seed.ts` seeds a fleet of 500 vehicles over 90 days, and `pnpm --filter @routly/backend db:explain` prints plans for the hot queries. A change to a hot query shows its plan before and after in the PR.

## Rollout

Each step lands as one or more issues in the epic. Nothing is migrated, because each step resets dev, test and demo data.

1. Perf seed and plan harness, so later steps can be measured.
2. The Postgres baseline: conventions, ids, tenancy columns, one squashed migration and updated seeds.
   Until the first release it stays the only migration: `prisma/schema.prisma` and `prisma/sql/*.sql` are the source, `pnpm --filter @routly/backend db:baseline` regenerates `00000000000000_baseline`, and every later schema step below regenerates it instead of adding a migration (#530). At the first release the baseline is frozen and a normal numbered chain starts after it.
3. Domain merges, which can run in parallel:
   - trips into `activity`;
   - devices and assignment history;
   - configuration normalisation.
4. Events absorb geofence events, then partitioning and retention by partition.
5. ClickHouse migrations, then latest positions and rollups. The Postgres telemetry backend follows the same contract.
6. Hot paths: ingest batch context, calculator state, batched writes, indexes, keyset pagination, object storage for files.

## Related

- [Storage](./storage.md)
- [Telemetry ingestion](./telemetry-ingestion.md)
- [Multi-tenancy](./multi-tenancy.md)
- [Data model](../reference/data-model.md)
