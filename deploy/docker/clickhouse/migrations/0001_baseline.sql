-- ClickHouse schema for Routly: telemetry and what is derived from it.
--
-- {{TTL_DAYS}} is the raw-point retention, filled in by `ch:migrate`: 90 days,
-- the longest window the product offers, or 7 with `--dev`. It is a parameter
-- of this migration, not a second copy of the file.
--
-- Every optional measurement is Nullable. A tracker that sends no fuel level
-- has no fuel level; it did not report an empty tank, and `DEFAULT 0` stored
-- exactly that.
--
-- The nullable-column and dedup rules are in docs/architecture/database.md.

CREATE DATABASE IF NOT EXISTS routly;

CREATE TABLE IF NOT EXISTS routly.telemetry (
    ident            LowCardinality(String),
    timestamp        DateTime64(3) CODEC(DoubleDelta, LZ4),
    lat              Float64 CODEC(Gorilla, LZ4),
    lon              Float64 CODEC(Gorilla, LZ4),
    -- UInt8, so the range is 0-255. `normalizeSpeed` in
    -- apps/backend/src/plugins/telemetry/messageRow.ts clamps to exactly this,
    -- because a value the column refuses fails the whole insert and the
    -- provider redelivers the batch for ever.
    speed            UInt8,
    course           UInt16 CODEC(Delta, LZ4),
    ignition         UInt8,
    altitude         Nullable(Float32) CODEC(Gorilla, LZ4),
    satellites       Nullable(UInt8),
    hdop             Nullable(Float32) CODEC(Gorilla, LZ4),
    gsm_signal       Nullable(UInt8),
    fuel_level       Nullable(Float32) CODEC(Gorilla, LZ4),
    mileage          Nullable(Float64) CODEC(Gorilla, LZ4),
    battery_voltage  Nullable(Float32) CODEC(Gorilla, LZ4),
    external_voltage Nullable(Float32) CODEC(Gorilla, LZ4),
    -- Everything else the device sent, by sensor name. A Map rather than a
    -- second table: at fifteen-odd channels per message a row per channel
    -- would multiply this table by twenty. LowCardinality keys because a fleet
    -- has tens of sensor names and millions of rows.
    sensors          Map(LowCardinality(String), Float64) DEFAULT map(),
    -- When the server wrote the row: the tie-break between two copies of the
    -- same point. Never set by the device.
    ingested_at      DateTime64(3) DEFAULT now64(3) CODEC(DoubleDelta, LZ4),
    -- Lets a read of one sensor's series skip the parts that never saw it.
    INDEX sensor_keys mapKeys(sensors) TYPE bloom_filter(0.01) GRANULARITY 4
)
ENGINE = ReplacingMergeTree(ingested_at)
PARTITION BY toYYYYMMDD(timestamp)
ORDER BY (ident, timestamp)
TTL toDateTime(timestamp) + INTERVAL {{TTL_DAYS}} DAY
-- The window is what makes `insert_deduplication_token` work on a table that
-- is not replicated: a batch retried after a timeout is dropped at insert time
-- instead of being stored twice until a merge.
SETTINGS index_granularity = 8192, ttl_only_drop_parts = 1,
         non_replicated_deduplication_window = 1000;

-- One row per tracker, every telemetry column. It is the fallback behind the
-- hot copy in Redis, read as argMax(...) GROUP BY ident, never FINAL. Versioned
-- by `timestamp`, the time the message describes: a tracker flushing an hour of
-- buffered points must not let the newest arrival beat the newest position.
CREATE TABLE IF NOT EXISTS routly.latest_position (
    ident            LowCardinality(String),
    timestamp        DateTime64(3),
    lat              Float64,
    lon              Float64,
    speed            UInt8,
    course           UInt16,
    ignition         UInt8,
    altitude         Nullable(Float32),
    satellites       Nullable(UInt8),
    hdop             Nullable(Float32),
    gsm_signal       Nullable(UInt8),
    fuel_level       Nullable(Float32),
    mileage          Nullable(Float64),
    battery_voltage  Nullable(Float32),
    external_voltage Nullable(Float32)
)
ENGINE = ReplacingMergeTree(timestamp)
ORDER BY (ident)
TTL toDateTime(timestamp) + INTERVAL {{TTL_DAYS}} DAY;

CREATE MATERIALIZED VIEW IF NOT EXISTS routly.mv_latest_position
TO routly.latest_position
AS SELECT
    ident, timestamp, lat, lon, speed, course, ignition, altitude, satellites,
    hdop, gsm_signal, fuel_level, mileage, battery_voltage, external_voltage
FROM routly.telemetry;
