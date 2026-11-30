/**
 * Replay real telemetry through the calculators and report what they emit.
 *
 * Written while auditing the calculators against production, and it earned its
 * place immediately: a fuel-drain rate fix that looked right in a unit test
 * computed to zero on real data, because these devices go quiet for minutes and
 * the six-reading smoothing window it divided by spanned hours. Nothing but
 * real telemetry would have shown that.
 *
 * Export a slice from ClickHouse:
 *
 *   docker exec routly-clickhouse clickhouse-client -q "
 *     SELECT ident, toUnixTimestamp64Milli(timestamp) AS ts, lat, lon, speed,
 *            course, ignition, fuel_level, mileage, satellites, hdop
 *     FROM routly.telemetry ORDER BY ident, timestamp FORMAT JSONEachRow" > slice.jsonl
 *
 * Then:  npx tsx scripts/replay-telemetry.ts slice.jsonl
 *
 * Messages are fed in batches of twenty with state carried between them, which
 * is how ingestion does it — process them one at a time and the state machines
 * never see the boundaries where the interesting failures live.
 */
import { readFileSync } from 'node:fs';
import { getAllInitialStates, processMessagesBatch } from '../src/services/calculators/index.js';
import type { NormalizedMessage } from '../src/types/telemetry.js';

const path = process.argv[2];
if (!path) {
  console.error('Usage: npx tsx scripts/replay-telemetry.ts <slice.jsonl>');
  console.error('Export the slice from ClickHouse first — the query is at the top of this file.');
  process.exit(1);
}

/**
 * One exported row, as the ClickHouse query at the top of this file produces
 * it. Written down because the mapping below reads ten of its columns, and an
 * export missing one of them should fail here rather than three functions
 * later with a NaN.
 */
interface TelemetryRow {
  ident: string;
  ts: number | string;
  lat: number;
  lon: number;
  speed: number;
  course: number;
  satellites: number;
  hdop: number;
  ignition: number;
  fuel_level: number;
  mileage: number;
}

function readRows(file: string): TelemetryRow[] {
  let text: string;
  try {
    text = readFileSync(file, 'utf8');
  } catch (error) {
    console.error(`Cannot read ${file}: ${error instanceof Error ? error.message : error}`);
    process.exit(1);
  }

  return text
    .trim()
    .split('\n')
    .map((line, index) => {
      try {
        return JSON.parse(line) as TelemetryRow;
      } catch {
        // One truncated line would end the run with `Unexpected end of JSON
        // input` and no hint which of the two million it was.
        console.error(
          `${file}:${index + 1} is not valid JSON. Expected one JSONEachRow record per line.`
        );
        process.exit(1);
      }
    });
}

const rows = readRows(path);

const byIdent = new Map<string, NormalizedMessage[]>();
for (const r of rows) {
  const m = {
    ident: r.ident,
    timestamp: new Date(Number(r.ts)),
    lat: r.lat,
    lon: r.lon,
    altitude: 0,
    speed: r.speed,
    course: r.course,
    satellites: r.satellites,
    hdop: r.hdop,
    positionValid: r.lat !== 0 || r.lon !== 0,
    ignition: r.ignition === 1,
    movement: r.speed > 0,
    gsmSignal: null,
    batteryVoltage: null,
    externalVoltage: null,
    fuelLevel: r.fuel_level > 0 ? r.fuel_level : null,
    mileage: r.mileage > 0 ? r.mileage : null,
  } as NormalizedMessage;
  if (!byIdent.has(r.ident)) byIdent.set(r.ident, []);
  byIdent.get(r.ident)!.push(m);
}

// Feed in batches of 20, carrying state, as ingestion does.
const states = new Map<string, Map<string, Record<string, unknown>>>();
for (const ident of byIdent.keys()) {
  const d = new Map<string, Record<string, unknown>>();
  for (const [n, s] of Object.entries(getAllInitialStates())) d.set(n, s);
  states.set(ident, d);
}

const counts = new Map<string, number>();
const samples = new Map<string, unknown[]>();
// Payloads are kept per type for inspection; the count above is the true total.
const SAMPLE_CAP = 200;
let processed = 0;

for (const [ident, messages] of byIdent) {
  for (let i = 0; i < messages.length; i += 20) {
    const slice = messages.slice(i, i + 20);
    const res = processMessagesBatch(
      slice.map((m) => ({ message: m, vehicleId: ident, organizationId: 'org', deviceKey: ident })),
      states
    );
    processed += slice.length;
    for (const u of res.stateUpdates) {
      states.get(u.deviceKey)!.set(u.calculatorName, u.state);
    }
    for (const e of res.events) {
      counts.set(e.type, (counts.get(e.type) ?? 0) + 1);
      const arr = samples.get(e.type) ?? [];
      if (arr.length < SAMPLE_CAP) {
        // A trip's eco-score lives on the event rather than in its data, and
        // the component scores are what you need to see when tuning: a total
        // of 57 says nothing about which of the five parts produced it.
        const b = e.ecoBreakdown;
        arr.push(
          b
            ? {
                ...e.data,
                fuel: b.fuel.score,
                idling: b.idling.score,
                harsh: b.harsh.score,
                speeding: b.speeding.score,
                litres: b.metrics.fuelConsumedLiters,
                fuelCoverage: b.metrics.fuelCoverage,
              }
            : e.data
        );
        samples.set(e.type, arr);
      }
    }
  }
}

console.log(`${byIdent.size} vehicles, ${processed} messages\n`);
console.log('events raised:');
for (const [t, c] of [...counts].sort((a, b) => b[1] - a[1])) {
  console.log(`  ${t.padEnd(20)} ${c}`);
}
const drains = (samples.get('FUEL_DRAIN') ?? []) as Array<Record<string, unknown>>;
if (drains.length) {
  console.log('\nevery fuel drain, with the evidence it was judged on:');
  for (const d of drains) {
    console.log(
      `  ${d.drainAmount} L at ${d.drainRateLps} L/s, vehicle doing ${d.speed} km/h, ${Number(d.timeSinceLastReading) / 1000}s since the last reading`
    );
  }
}
// A second argument dumps every payload of one event type in full, which is
// how you check whether trips and idle periods are believable rather than
// merely countable.
const dumpType = process.argv[3];
if (dumpType) {
  const arr = samples.get(dumpType) ?? [];
  const total = counts.get(dumpType) ?? 0;
  console.log(
    `\n${dumpType} payloads: showing ${arr.length} of ${total}` +
      (arr.length < total ? ` (kept the first ${SAMPLE_CAP})` : '')
  );
  for (const d of arr) console.log(`  ${JSON.stringify(d)}`);
} else {
  console.log('\none sample payload per interesting event type:');
  for (const [t, arr] of samples) {
    if (
      ['FUEL_DRAIN', 'HARSH_BRAKING', 'HARSH_ACCELERATION', 'HARSH_CORNERING', 'TRIP_END'].includes(
        t
      )
    )
      console.log(`  ${t}: ${JSON.stringify(arr[0])?.slice(0, 150)}`);
  }
}
