import type { VehicleResponse } from '../contractSupport';
import { filterFuelEvents } from '../operations';
import { activities } from '../timeline';

/**
 * The planned week, as the tracker's messages read it: what the vehicle was
 * doing at a moment, how fast it went, and how much distance, engine time and
 * fuel lay between that moment and its last message.
 *
 * The Data tab's charts, log and live state are computed from this, so they
 * tell the day strip's story — parked till six, then trips with idling
 * between them — rather than a curve of their own. Cumulative sums per span
 * make every question a bisection, since the log asks once per message.
 */

type SpanType = 'trip' | 'idle' | 'parking';

interface Span {
  type: SpanType;
  begin: number;
  end: number;
  open: boolean;
  distance: number;
  /** Totals from the week's start to this span's begin. */
  km: number;
  onMs: number;
  idleMs: number;
}

interface Speeding {
  begin: number;
  end: number;
  maxSpeed: number;
  limit: number;
}

interface Timeline {
  spans: Span[];
  speeding: Speeding[];
}

const timelines = new Map<string, Timeline | null>();

function build(vehicle: VehicleResponse): Timeline | null {
  const lastAt = vehicle.lastPosition ? Date.parse(vehicle.lastPosition.timestamp) : Date.now();
  const own = activities.filter((row) => row.vehicleId === vehicle.id);
  const metric = (row: (typeof own)[number], key: string) =>
    Number((row.metrics as Record<string, number | undefined>)[key] ?? 0);
  const spans: Span[] = [];
  let km = 0;
  let onMs = 0;
  let idleMs = 0;
  for (const row of own
    .filter((r) => r.type !== 'speeding')
    .sort((a, b) => a.begin.localeCompare(b.begin))) {
    const begin = Date.parse(row.begin);
    const end = row.end === null ? Math.max(begin, lastAt) : Date.parse(row.end);
    const type = row.type as SpanType;
    const distance = type === 'trip' ? metric(row, 'distance') : 0;
    // The plan cuts the night at midnight; the engine does not know that.
    const previous = spans.at(-1);
    if (type === 'parking' && previous?.type === 'parking' && previous.end === begin) {
      previous.end = end;
      previous.open = row.end === null;
      continue;
    }
    spans.push({ type, begin, end, open: row.end === null, distance, km, onMs, idleMs });
    km += distance;
    if (type !== 'parking') onMs += end - begin;
    if (type === 'idle') idleMs += end - begin;
  }
  if (!spans.length) return null;
  const speeding = own
    .filter((row) => row.type === 'speeding' && row.end !== null)
    .map((row) => ({
      begin: Date.parse(row.begin),
      end: Date.parse(row.end ?? row.begin),
      maxSpeed: metric(row, 'maxSpeed'),
      limit: metric(row, 'speedLimit') || (vehicle.speedLimit ?? 90),
    }));
  return { spans, speeding };
}

function timelineOf(vehicle: VehicleResponse): Timeline | null {
  if (!timelines.has(vehicle.id)) timelines.set(vehicle.id, build(vehicle));
  return timelines.get(vehicle.id) ?? null;
}

/** The span holding `t`: the last one to begin at or before it. */
function spanAt(spans: Span[], t: number): Span {
  let low = 0;
  let high = spans.length - 1;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (spans[middle].begin <= t) low = middle;
    else high = middle - 1;
  }
  return spans[low];
}

/** Two minutes to get up to speed, two to stop; a wave of traffic between. */
function tripSpeed(span: Span, t: number, limit: number, speeding: Speeding[], wobble: number) {
  const hours = (span.end - span.begin) / 3_600_000;
  const average = hours > 0 ? span.distance / hours : 0;
  const ramp = Math.min(1, (t - span.begin) / 120_000, span.open ? 1 : (span.end - t) / 120_000);
  const wave = 1 + 0.16 * Math.sin((t - span.begin) / 210_000 + span.begin / 1e7);
  // Under the limit except where the plan says it was crossed.
  let speed = Math.min(average * 1.12 * wave + wobble * 7, limit - 3) * Math.max(0, ramp);
  const over = speeding.find((s) => t >= s.begin && t <= s.end);
  if (over) {
    const f = (t - over.begin) / Math.max(1, over.end - over.begin);
    speed = over.limit + 2 + (over.maxSpeed - over.limit - 2) * Math.sin(Math.PI * f);
  }
  return Math.max(0, Math.round(speed));
}

export interface PlannedMoment {
  type: SpanType;
  speed: number;
  /** How long into its span. */
  intoMs: number;
  /** Totals from the week's start to this moment. */
  km: number;
  onMs: number;
  idleMs: number;
}

/** The plan at a moment, or null before the week (or for a vehicle without one). */
export function plannedAt(vehicle: VehicleResponse, t: number, wobble = 0): PlannedMoment | null {
  const timeline = timelineOf(vehicle);
  if (!timeline || t < timeline.spans[0].begin) return null;
  const span = spanAt(timeline.spans, t);
  const into = Math.min(t, span.end) - span.begin;
  const share = span.end > span.begin ? into / (span.end - span.begin) : 0;
  const limit = vehicle.speedLimit ?? 90;
  return {
    type: span.type,
    speed: span.type === 'trip' ? tripSpeed(span, t, limit, timeline.speeding, wobble) : 0,
    intoMs: into,
    km: span.km + span.distance * share,
    onMs: span.onMs + (span.type === 'parking' ? 0 : into),
    idleMs: span.idleMs + (span.type === 'idle' ? into : 0),
  };
}

/** Where the plan's week begins for a vehicle, or null without one. */
export function planStartOf(vehicle: VehicleResponse): number | null {
  return timelineOf(vehicle)?.spans[0].begin ?? null;
}

const fuelSteps = new Map<string, { t: number; litres: number }[]>();

/** Litres the fuel module's fills put in, minus its drains, between two moments. */
export function refuelledBetween(vehicleId: string, from: number, to: number): number {
  let steps = fuelSteps.get(vehicleId);
  if (!steps) {
    steps = filterFuelEvents({ vehicleIds: new Set([vehicleId]) }).map((e) => ({
      t: Date.parse(e.timestamp),
      litres: e.type === 'FUEL_FILL' ? e.volume : -e.volume,
    }));
    fuelSteps.set(vehicleId, steps);
  }
  return steps.reduce((sum, step) => (step.t > from && step.t <= to ? sum + step.litres : sum), 0);
}
