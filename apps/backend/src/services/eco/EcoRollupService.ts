/**
 * EcoRollupService
 *
 * Aggregates per-trip eco scores from the POSTGRES Event table (TRIP_END rows
 * carrying ecoScore + ecoBreakdown) into driver / vehicle / fleet rollups over a
 * date range.
 *
 * NOTE (v1): rollups read directly from Postgres because ecoScore lives on the
 * Event row. A ClickHouse materialized-view rollup is a future optimization for
 * high-cardinality fleets and is intentionally NOT implemented here.
 */

import type { PrismaClient } from '@prisma/client';
import { toSeverity } from 'fleet-telematics-analytics';
import type {
  DriverEcoSummary,
  EcoBreakdown,
  FleetEcoSummary,
  TripEcoRow,
  VehicleEcoSummary,
} from '../../types/ecodriving.js';
import { type Acc, addToAcc, emptyAcc, summarize } from './EcoRollupAcc.js';
import { type EcoRollupFilter, fetchScoredEvents, type ScoredEvent } from './EcoRollupFetch.js';

export type { EcoRollupFilter } from './EcoRollupFetch.js';

export async function rollupTrips(
  prisma: PrismaClient,
  filter: EcoRollupFilter,
  limit = 200
): Promise<TripEcoRow[]> {
  const events = await fetchScoredEvents(prisma, filter, limit);
  return events
    .filter((e) => e.breakdown !== null)
    .map((e) => {
      const durationSec = e.breakdown?.metrics?.durationSec ?? 0;
      const startTime = new Date(e.timestamp.getTime() - durationSec * 1000);
      return {
        tripId: e.id,
        vehicleId: e.vehicleId,
        vehicleName: e.vehicleName,
        driverId: e.driverId,
        startTime: startTime.toISOString(),
        endTime: e.timestamp.toISOString(),
        ecoScore: e.ecoScore,
        level: toSeverity(e.ecoScore),
        breakdown: e.breakdown as EcoBreakdown,
      };
    });
}

/** Build per-vehicle summaries from an already-loaded event set (no DB I/O). */
function summarizeVehicles(events: ScoredEvent[]): VehicleEcoSummary[] {
  const byVehicle = new Map<string, { acc: Acc; ev: ScoredEvent }>();
  for (const ev of events) {
    let entry = byVehicle.get(ev.vehicleId);
    if (!entry) {
      entry = { acc: emptyAcc(), ev };
      byVehicle.set(ev.vehicleId, entry);
    }
    addToAcc(entry.acc, ev);
  }
  return [...byVehicle.entries()]
    .map(([vehicleId, { acc, ev }]) => ({
      vehicleId,
      vehicleName: ev.vehicleName,
      plateNumber: ev.plateNumber,
      ...summarize(acc),
    }))
    .sort((a, b) => (b.avgEcoScore ?? 0) - (a.avgEcoScore ?? 0));
}

export async function rollupVehicles(
  prisma: PrismaClient,
  filter: EcoRollupFilter
): Promise<VehicleEcoSummary[]> {
  const events = await fetchScoredEvents(prisma, filter);
  return summarizeVehicles(events);
}

export async function rollupDrivers(
  prisma: PrismaClient,
  filter: EcoRollupFilter
): Promise<DriverEcoSummary[]> {
  const events = await fetchScoredEvents(prisma, filter);
  const byDriver = new Map<string, { acc: Acc; name: string | null }>();
  for (const ev of events) {
    const key = ev.driverId ?? '__unassigned__';
    let entry = byDriver.get(key);
    if (!entry) {
      entry = { acc: emptyAcc(), name: ev.driverName };
      byDriver.set(key, entry);
    }
    addToAcc(entry.acc, ev);
  }
  return [...byDriver.entries()]
    .map(([key, { acc, name }]) => ({
      driverId: key === '__unassigned__' ? null : key,
      driverName: name,
      ...summarize(acc),
    }))
    .sort((a, b) => (b.avgEcoScore ?? 0) - (a.avgEcoScore ?? 0));
}

export async function rollupFleet(
  prisma: PrismaClient,
  filter: EcoRollupFilter
): Promise<FleetEcoSummary> {
  // Load the scored event set ONCE and derive both the fleet-wide accumulator
  // and the per-vehicle summaries from it (avoids a second identical DB scan).
  const events = await fetchScoredEvents(prisma, filter);

  const acc = emptyAcc();
  for (const ev of events) addToAcc(acc, ev);

  const vehicles = summarizeVehicles(events);
  const scored = vehicles.filter((v) => v.avgEcoScore !== null);
  const best = scored.length > 0 ? scored[0] : null; // already sorted desc
  const worst = scored.length > 0 ? scored[scored.length - 1] : null;

  return {
    ...summarize(acc),
    bestVehicleId: best?.vehicleId ?? null,
    worstVehicleId: worst?.vehicleId ?? null,
  };
}
