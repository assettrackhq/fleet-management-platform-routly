import { statusOf, vehicles } from './data';
import { type DrivingProfile, drivingProfileOf, speedingIn } from './drivingProfile';
import { localMidnight } from './localDays';

/**
 * Two working weeks per vehicle, drawn as intervals: overnight parking, then
 * four to eight trips with idling and parking between them, from local midnight.
 *
 * The demo's only trips: the logbook, a trip's page and replay, the day
 * timeline and every per-day total read these spans, so they all agree. The
 * day strip reads them too, so a day has to look like a day —
 * a 24-hour bar of three stray intervals reads as a broken tracker. Today ends
 * where the vehicle's live state is: an open trip for one that is moving, an
 * open idle for one idling, an open parking for one parked, and nothing after
 * the last report for one that went offline.
 *
 * Not drawn from `faker`, whose fingerprints would move with every draw added
 * here: a seeded generator per vehicle and day keeps the plan stable instead.
 */

const DAY_MS = 86_400_000;
const MIN_MS = 60_000;
export const PLAN_DAYS = 14;

/** Places a trip begins and ends at, in the same city as the fleet. */
export const STREETS = [
  'Puławska, Warszawa',
  'Aleje Jerozolimskie, Warszawa',
  'Marszałkowska, Warszawa',
  'Wał Miedzeszyński, Warszawa',
  'Modlińska, Warszawa',
  'Górczewska, Warszawa',
  'Grójecka, Warszawa',
  'Trasa Łazienkowska, Warszawa',
];

interface PlannedSpan {
  type: 'trip' | 'idle' | 'parking' | 'speeding';
  begin: number;
  end: number | null;
  distance?: number;
  maxSpeed?: number;
  from?: string;
  to?: string;
}

/** mulberry32: tiny, seeded, and good enough to scatter a timetable. */
export function seeded(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

const round1 = (value: number) => Math.round(value * 10) / 10;
const sec = (ms: number) => Math.round(ms / 1000) * 1000; // ISO times name the span's instant

/** Ends a span early; a trip cut short drove only its share of the distance. */
function shorten(span: PlannedSpan, end: number) {
  if (span.type === 'trip' && span.distance !== undefined && span.end !== null) {
    const whole = span.end - span.begin;
    span.distance = whole > 0 ? round1((span.distance * (end - span.begin)) / whole) : 0;
  }
  span.end = end;
}

/** One calendar day, whole, before it is cut at "now". */
function planWholeDay(
  vehicleIndex: number,
  dayStart: number,
  towed: boolean,
  speedLimit: number,
  profile: DrivingProfile
): PlannedSpan[] {
  const random = seeded(vehicleIndex * 7_919 + Math.floor(dayStart / DAY_MS));
  const between = (min: number, max: number) => min + random() * (max - min);
  // Speeding draws from its own sequence, so the profile never moves a trip.
  const speedRandom = seeded(vehicleIndex * 7_919 + Math.floor(dayStart / DAY_MS) + 0x5bd1);
  // The next local midnight: a day the clocks change on is 23 or 25 hours long.
  const dayEnd = localMidnight(dayStart, 1);

  let at = sec(dayStart + between(5.5, 8) * 60 * MIN_MS);
  const spans: PlannedSpan[] = [{ type: 'parking', begin: dayStart, end: at }];
  const tripCount = 4 + Math.floor(random() * 5);
  let place = STREETS[vehicleIndex % STREETS.length];

  for (let k = 0; k < tripCount && at < dayEnd; k++) {
    const minutes = between(15, 75);
    const speed = between(32, towed ? 68 : 62);
    const to = STREETS[(vehicleIndex + k * 3 + 1) % STREETS.length];
    const end = sec(at + minutes * MIN_MS);
    // A trip ends on the day it began, so a day's trips are all of its distance.
    if (end >= dayEnd) break;
    const maxSpeed = Math.round(speed * between(1.35, 1.7));
    const trip: PlannedSpan = {
      type: 'trip',
      begin: at,
      end,
      distance: round1((minutes / 60) * speed),
      maxSpeed,
      from: place,
      to,
    };
    spans.push(trip);
    // Speeds on its profile's share of trips (a trailer at its tractor's speed).
    const speeding = speedingIn(profile, speedRandom, at, minutes, speedLimit);
    if (speeding) {
      trip.maxSpeed = Math.max(maxSpeed, speeding.maxSpeed);
      spans.push({ type: 'speeding', ...speeding });
    }
    place = to;
    at = end;
    // A towed asset has no engine to idle: it stands, which is parking.
    if (!towed) {
      const idle = sec(between(3, 14) * MIN_MS);
      spans.push({ type: 'idle', begin: at, end: at + idle });
      at += idle;
    }
    const isLast = k === tripCount - 1;
    const park = isLast ? dayEnd - at : sec(between(20, 110) * MIN_MS);
    spans.push({ type: 'parking', begin: at, end: Math.min(dayEnd, at + park) });
    at += park;
  }
  // Parked until midnight after the last trip; what an idle runs past it is cut.
  const tail = spans[spans.length - 1];
  if (tail.end !== null && tail.end < dayEnd) tail.end = dayEnd;
  return spans
    .filter((span) => span.begin < dayEnd)
    .map((span) => ({ ...span, end: Math.min(span.end ?? dayEnd, dayEnd) }));
}

/** Cuts a day at the vehicle's last report and makes its tail agree with the live status. */
function cutAt(spans: PlannedSpan[], endAt: number, status: string): PlannedSpan[] {
  const kept = spans
    .filter((span) => span.begin < endAt)
    .map((span) => {
      const copy = { ...span };
      if (copy.end !== null && copy.end > endAt) shorten(copy, endAt);
      return copy;
    });
  if (status === 'offline') return kept;

  const wanted = status === 'moving' ? 'trip' : status === 'idle' ? 'idle' : 'parking';
  const timeline = kept.filter((span) => span.type !== 'speeding');
  const last = timeline[timeline.length - 1];
  if (last?.type === wanted) {
    last.end = null;
    return kept;
  }
  const lead = (wanted === 'trip' ? 14 : wanted === 'idle' ? 4 : 9) * MIN_MS;
  // A last span that began under a minute before the cut has no room to keep
  // its minute: shortened, it would end after `endAt`, a closed trip in the
  // future. The open span takes its place instead.
  const replaced = last !== undefined && last.begin + MIN_MS > endAt ? last : undefined;
  const begin =
    replaced?.begin ?? (last ? Math.max(last.begin + MIN_MS, endAt - lead) : endAt - lead);
  if (last && !replaced) shorten(last, begin);
  const place = [...timeline].reverse().find((span) => span !== replaced && span.to)?.to;
  return [
    ...kept.filter((span) => span !== replaced && (span.type !== 'speeding' || span.begin < begin)),
    { type: wanted, begin, end: null, from: place },
  ];
}

export interface VehicleDay {
  vehicleId: string;
  dayStart: number;
  spans: PlannedSpan[];
}

/** The plan for every vehicle, newest day first. */
export function planDays(now = Date.now()): VehicleDay[] {
  return vehicles.flatMap((vehicle, index) => {
    const towed = vehicle.assetClass === 'UNPOWERED';
    const lastSeen = vehicle.lastPosition ? Date.parse(vehicle.lastPosition.timestamp) : now;
    const status = statusOf(vehicle.lastPosition);
    // The plan ends at the last report. Just after midnight that report can be
    // yesterday's: an offline vehicle then has yesterday cut and an empty today,
    // while a live one is still doing now what it reported, so today is its day.
    const live = status !== 'offline';
    const cut = live && lastSeen <= localMidnight(now, 0) ? now : Math.min(lastSeen, now);
    return Array.from({ length: PLAN_DAYS }, (_, daysBack) => {
      const dayStart = localMidnight(now, -daysBack);
      const whole = planWholeDay(
        index,
        dayStart,
        towed,
        vehicle.speedLimit ?? 90,
        drivingProfileOf(vehicle.id)
      );
      const spans =
        cut >= localMidnight(dayStart, 1) ? whole : cut > dayStart ? cutAt(whole, cut, status) : [];
      return { vehicleId: vehicle.id, dayStart, spans };
    });
  });
}
