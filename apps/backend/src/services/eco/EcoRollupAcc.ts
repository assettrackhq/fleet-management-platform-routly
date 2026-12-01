import { toSeverity } from 'fleet-telematics-analytics';
import type { SeverityLevel } from '../../types/ecodriving.js';
import type { ScoredEvent } from './EcoRollupFetch.js';

/** Running accumulator for averaging scores + component sub-scores + totals. */
export interface Acc {
  count: number;
  scoreSum: number;
  fuelSum: number;
  fuelN: number;
  idlingSum: number;
  idlingN: number;
  harshSum: number;
  harshN: number;
  speedingSum: number;
  speedingN: number;
  rpmSum: number;
  rpmN: number;
  distanceKm: number;
  durationSec: number;
  idleSec: number;
  harshAccel: number;
  harshBrake: number;
  harshCorner: number;
  fuelLiters: number;
  fuelLitersN: number;
  fuelDistanceKm: number;
}

export function emptyAcc(): Acc {
  return {
    count: 0,
    scoreSum: 0,
    fuelSum: 0,
    fuelN: 0,
    idlingSum: 0,
    idlingN: 0,
    harshSum: 0,
    harshN: 0,
    speedingSum: 0,
    speedingN: 0,
    rpmSum: 0,
    rpmN: 0,
    distanceKm: 0,
    durationSec: 0,
    idleSec: 0,
    harshAccel: 0,
    harshBrake: 0,
    harshCorner: 0,
    fuelLiters: 0,
    fuelLitersN: 0,
    fuelDistanceKm: 0,
  };
}

export function addToAcc(acc: Acc, ev: ScoredEvent): void {
  acc.count += 1;
  acc.scoreSum += ev.ecoScore;
  const b = ev.breakdown;
  if (!b) return;
  acc.fuelSum += b.fuel.score;
  acc.fuelN += 1;
  acc.idlingSum += b.idling.score;
  acc.idlingN += 1;
  acc.harshSum += b.harsh.score;
  acc.harshN += 1;
  acc.speedingSum += b.speeding.score;
  acc.speedingN += 1;
  if (b.rpm) {
    acc.rpmSum += b.rpm.score;
    acc.rpmN += 1;
  }
  const m = b.metrics;
  if (m) {
    acc.distanceKm += m.distanceKm ?? 0;
    acc.durationSec += m.durationSec ?? 0;
    acc.idleSec += m.idleSec ?? 0;
    acc.harshAccel += m.harshAccelCount ?? 0;
    acc.harshBrake += m.harshBrakeCount ?? 0;
    acc.harshCorner += m.harshCornerCount ?? 0;
    if (typeof m.fuelConsumedLiters === 'number') {
      acc.fuelLiters += m.fuelConsumedLiters;
      acc.fuelLitersN += 1;
      // The kilometres these litres were burnt over. `distanceKm` above counts
      // every trip, including the ones from vehicles with no fuel sensor at
      // all; dividing the litres by it understates consumption by whatever
      // share of the fleet cannot report. With a quarter of the vehicles
      // reporting, that read as 11.7 L/100km against the fuel page's 82.6.
      acc.fuelDistanceKm += m.distanceKm ?? 0;
    }
  }
}

function avg(sum: number, n: number): number | null {
  return n > 0 ? round2(sum / n) : null;
}

export function summarize(acc: Acc) {
  const avgEcoScore = avg(acc.scoreSum, acc.count);
  const level: SeverityLevel | null = avgEcoScore !== null ? toSeverity(avgEcoScore) : null;
  return {
    tripCount: acc.count,
    avgEcoScore,
    level,
    components: {
      fuel: avg(acc.fuelSum, acc.fuelN),
      idling: avg(acc.idlingSum, acc.idlingN),
      harsh: avg(acc.harshSum, acc.harshN),
      speeding: avg(acc.speedingSum, acc.speedingN),
      rpm: avg(acc.rpmSum, acc.rpmN),
    },
    totals: {
      distanceKm: round2(acc.distanceKm),
      durationSec: Math.round(acc.durationSec),
      idleSec: Math.round(acc.idleSec),
      harshAccelCount: acc.harshAccel,
      harshBrakeCount: acc.harshBrake,
      harshCornerCount: acc.harshCorner,
      fuelConsumedLiters: acc.fuelLitersN > 0 ? round2(acc.fuelLiters) : null,
      fuelDistanceKm: acc.fuelLitersN > 0 ? round2(acc.fuelDistanceKm) : null,
    },
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}
