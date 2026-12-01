import type { AccumulatorKind } from '@prisma/client';
import { haversineDistance } from 'fleet-telematics-analytics';
import { MAX_GAP_SECONDS } from 'fleet-telematics-store';
import type { NormalizedMessage } from '../../types/index.js';

export interface AccumulatorState {
  raw: number;
  offset: number;
  deviceRaw: number | null;
  lastLat: number | null;
  lastLon: number | null;
  lastAt: Date | null;
  /** Whether the engine was running as of `lastAt`. */
  lastOn: boolean;
}

/**
 * A gap longer than this is silence, not work.
 *
 * The engine-hours accumulator credits the time since the last message when
 * that message had the engine running. A tracker that loses signal in a tunnel
 * and returns an hour later would otherwise book an hour of engine time for a
 * van that was parked — and unlike a wrong interval, this one is permanent: it
 * goes into a running total that a service schedule is read off.
 */
export { MAX_GAP_SECONDS };

/**
 * A jump further than this in one step is a GPS artefact, not a journey.
 *
 * Trackers report the odd wild fix — a bad almanac, a reflection in a city
 * street — and integrating one adds kilometres that never happened to a total
 * nothing later corrects.
 */
const MAX_STEP_METRES = 20_000;

/** The reading, which is what everything outside this file wants. */
export function value(state: AccumulatorState): number {
  return state.raw + state.offset;
}

/**
 * One message, folded into a running total.
 *
 * Returns the new state, or null when the message says nothing about this
 * accumulator — a position-only message during a signal gap should leave the
 * total exactly as it was rather than writing a row to say so.
 */
export function accumulate(
  kind: AccumulatorKind,
  state: AccumulatorState,
  message: NormalizedMessage
): AccumulatorState | null {
  return kind === 'ODOMETER' ? odometer(state, message) : engineHours(state, message);
}

/**
 * Device odometer when the device has one, GPS integration when it does not.
 *
 * The awkward case is a device that starts reporting one mid-life, or whose
 * counter is reset by a workshop. Following its number directly would move the
 * reading — down to the device's own zero, or up to a figure that includes the
 * years before this system saw the vehicle. So a device counter is only ever
 * followed by its *difference*: the first reading establishes a baseline and
 * adds nothing, and every later one adds what it advanced by.
 */
function odometer(state: AccumulatorState, message: NormalizedMessage): AccumulatorState | null {
  const device = message.mileage;

  if (device !== null && device !== undefined && Number.isFinite(device)) {
    const metres = device * 1000;

    // First sight of the device's counter, or a counter that went backwards —
    // a workshop reset, a replaced unit. Re-baseline rather than subtract a
    // negative, which would take the reading down with it.
    if (state.deviceRaw === null || metres < state.deviceRaw) {
      return { ...state, deviceRaw: metres, ...position(message) };
    }

    return {
      ...state,
      raw: state.raw + (metres - state.deviceRaw),
      deviceRaw: metres,
      ...position(message),
    };
  }

  // No device counter: integrate the track.
  if (message.lat === null || message.lon === null) return null;
  if (state.lastLat === null || state.lastLon === null) {
    return { ...state, ...position(message) };
  }

  const step = haversineDistance(state.lastLat, state.lastLon, message.lat, message.lon);
  return {
    ...state,
    raw: state.raw + (step > MAX_STEP_METRES ? 0 : step),
    ...position(message),
  };
}

/**
 * Ignition-on time, measured forwards from each message.
 *
 * The state at a message holds until the next one says otherwise, so a period
 * is counted when the *previous* message had the engine running — not when
 * both ends do. Requiring both loses the last stretch of every working period,
 * which on a tracker reporting every five minutes is five minutes lost each
 * time the engine stops. Systematic, always downward, and invisible against a
 * total nobody can check.
 */
function engineHours(state: AccumulatorState, message: NormalizedMessage): AccumulatorState | null {
  const running = message.ignition === true;
  const previous = state.lastAt;

  if (previous === null) {
    return { ...state, lastAt: message.timestamp, lastOn: running };
  }

  const seconds = (message.timestamp.getTime() - previous.getTime()) / 1000;
  // Out of order, or further apart than a gap this can honestly account for.
  const counted = state.lastOn && seconds > 0 && seconds <= MAX_GAP_SECONDS ? seconds : 0;

  return { ...state, raw: state.raw + counted, lastAt: message.timestamp, lastOn: running };
}

function position(message: NormalizedMessage) {
  return {
    lastLat: message.lat ?? null,
    lastLon: message.lon ?? null,
    lastAt: message.timestamp,
  };
}

/**
 * What `offset` has to become for the reading to be the declared figure.
 *
 * Calibration moves the offset and never `raw`: the accumulated value is a
 * record of what this system observed, and an operator correcting a dashboard
 * reading is not a claim that those observations were different.
 */
export function calibrate(state: AccumulatorState, declared: number): number {
  return declared - state.raw;
}
