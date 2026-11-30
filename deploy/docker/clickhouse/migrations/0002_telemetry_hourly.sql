-- Hourly rollup of telemetry, one row per device and hour, fed by a
-- materialised view on every insert into routly.telemetry.
--
-- It answers what the vehicle list, fleet health and the fuel screens used to
-- read raw points for: how many messages, how fast, how far, and where the fuel
-- level stood. A local day is the sum of its hours.
--
-- What it cannot hold is anything that needs two points at once. A view sees one
-- insert block, a few seconds of points, so it cannot find a refuel or measure a
-- gap. Refuels come from events, and moving time comes from trips.
--
-- Engine hours are the tracker's own counter, kept as the lowest and highest
-- value seen in the hour. They stay NULL when the tracker reports none.
--
-- A retried batch is dropped at the source and, with the dependent-view setting
-- on every insert, here too, so it does not count twice.
--
-- Hourly rows are kept two years, raw points ninety days.

CREATE TABLE IF NOT EXISTS routly.telemetry_hourly (
    ident              LowCardinality(String),
    hour               DateTime('UTC'),
    points             SimpleAggregateFunction(sum, UInt64),
    speed_sum          SimpleAggregateFunction(sum, UInt64),
    max_speed          SimpleAggregateFunction(max, UInt8),
    min_mileage        SimpleAggregateFunction(min, Nullable(Float64)),
    max_mileage        SimpleAggregateFunction(max, Nullable(Float64)),
    min_engine_hours   SimpleAggregateFunction(min, Nullable(Float64)),
    max_engine_hours   SimpleAggregateFunction(max, Nullable(Float64)),
    fuel_points        SimpleAggregateFunction(sum, UInt64),
    fuel_sum           SimpleAggregateFunction(sum, Float64),
    first_fuel         AggregateFunction(argMin, Float32, DateTime64(3)),
    last_fuel          AggregateFunction(argMax, Float32, DateTime64(3)),
    first_timestamp    SimpleAggregateFunction(min, DateTime64(3)),
    last_timestamp     SimpleAggregateFunction(max, DateTime64(3))
)
ENGINE = AggregatingMergeTree
PARTITION BY toYYYYMM(hour)
ORDER BY (ident, hour)
TTL hour + INTERVAL 730 DAY
SETTINGS ttl_only_drop_parts = 1, non_replicated_deduplication_window = 1000;

CREATE MATERIALIZED VIEW IF NOT EXISTS routly.mv_telemetry_hourly
TO routly.telemetry_hourly AS
SELECT
    ident,
    toStartOfHour(timestamp, 'UTC') AS hour,
    count() AS points,
    sum(toUInt64(speed)) AS speed_sum,
    max(speed) AS max_speed,
    min(mileage) AS min_mileage,
    max(mileage) AS max_mileage,
    min(engine_hours) AS min_engine_hours,
    max(engine_hours) AS max_engine_hours,
    countIf(fuel_level > 0) AS fuel_points,
    sumIf(toFloat64(assumeNotNull(fuel_level)), fuel_level > 0) AS fuel_sum,
    argMinStateIf(assumeNotNull(fuel_level), timestamp, fuel_level > 0) AS first_fuel,
    argMaxStateIf(assumeNotNull(fuel_level), timestamp, fuel_level > 0) AS last_fuel,
    min(timestamp) AS first_timestamp,
    max(timestamp) AS last_timestamp
FROM (
    SELECT
        ident,
        timestamp,
        speed,
        mileage,
        fuel_level,
        if(
            mapContains(sensors, 'can.engine.motorhours'),
            sensors['can.engine.motorhours'],
            if(mapContains(sensors, 'engine.motorhours'), sensors['engine.motorhours'], NULL)
        ) AS engine_hours
    FROM routly.telemetry
)
GROUP BY ident, hour;
