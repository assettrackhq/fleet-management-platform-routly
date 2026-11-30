import type { Rng } from './perfRng.js';
import { PERF } from './perfShape.js';
import type { Sink } from './perfSink.js';
import { DAY, MINUTE } from './perfTime.js';

/**
 * One statement per device, columns as arrays. The widest table by far, and
 * Prisma's `createMany` spends its time building parameters, not inserting.
 */
export async function telemetry(sink: Sink, rng: Rng, ident: string, first: number) {
  const step = PERF.telemetryStepMinutes * MINUTE;
  const at: string[] = [];
  const lat: number[] = [];
  const lon: number[] = [];
  const speed: number[] = [];
  const fuel: number[] = [];
  const mileage: number[] = [];
  let y = rng.float(50, 54);
  let x = rng.float(16, 24);
  let odometer = rng.int(1000, 90_000);
  for (let t = first; t < first + PERF.days * DAY; t += step) {
    const moving = rng.chance(0.4);
    y += rng.float(-0.002, 0.002);
    x += rng.float(-0.002, 0.002);
    odometer += moving ? 5 : 0;
    at.push(new Date(t).toISOString());
    lat.push(y);
    lon.push(x);
    speed.push(moving ? rng.int(20, 110) : 0);
    fuel.push(rng.float(10, 90));
    mileage.push(odometer);
  }
  await sink.prisma.$executeRaw`
    INSERT INTO telemetry (ident, "timestamp", lat, lon, speed, course, ignition, fuel_level, mileage)
    SELECT ${ident}, t, la, lo, sp, 0, (sp > 0)::int, fu, mi
    FROM unnest(${at}::timestamptz[], ${lat}::float8[], ${lon}::float8[], ${speed}::int[], ${fuel}::float8[], ${mileage}::float8[])
      AS u(t, la, lo, sp, fu, mi)`;
  // The hourly rollup the stats read, built from the points just written.
  await sink.prisma.$executeRaw`
    INSERT INTO telemetry_hourly
    SELECT ident,
      date_trunc('hour', "timestamp" AT TIME ZONE 'UTC') AT TIME ZONE 'UTC',
      count(*), sum(speed), max(speed), min(mileage), max(mileage), NULL, NULL,
      count(*) FILTER (WHERE fuel_level > 0),
      coalesce(sum(fuel_level) FILTER (WHERE fuel_level > 0), 0),
      (array_agg(fuel_level ORDER BY "timestamp" ASC) FILTER (WHERE fuel_level > 0))[1],
      min("timestamp") FILTER (WHERE fuel_level > 0),
      (array_agg(fuel_level ORDER BY "timestamp" DESC) FILTER (WHERE fuel_level > 0))[1],
      max("timestamp") FILTER (WHERE fuel_level > 0),
      min("timestamp"), max("timestamp")
    FROM telemetry WHERE ident = ${ident}
    GROUP BY ident, 2`;
  sink.count('telemetry', at.length);
}
