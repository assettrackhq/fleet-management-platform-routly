import { AsyncLocalStorage } from 'node:async_hooks';
import type { PrismaClient } from '@prisma/client';
import { deviceIdsAt } from '../devices/identWindows.js';

/** What every stage of ingest asks about a vehicle, and all it asks. */
export interface VehicleFacts {
  id: string;
  organizationId: string;
  name: string;
  plateNumber: string;
  groupId: string | null;
}

/**
 * What one ingest batch already knows about the vehicles in it.
 *
 * The device index is loaded once per batch and holds every vehicle the batch
 * can name, so profiles, alerts, notifications, webhooks and event persistence
 * ask `vehicleFacts` rather than each asking the database for the same few
 * columns again (six `vehicle.findMany` per batch). It answers from here and
 * goes to the database only for an id the index did not hold.
 *
 * Carried by `AsyncLocalStorage` rather than a parameter: the stages are
 * called from a dozen places, some of them outside ingest (a recalculation, a
 * test), and outside a batch `vehicleFacts` simply queries.
 */
interface BatchContext {
  vehicles: Map<string, VehicleFacts>;
  /** The tracker each vehicle has now, and since when. */
  installed: Map<string, InstalledDevice>;
}

export interface InstalledDevice {
  deviceId: string;
  since: Date;
}

const storage = new AsyncLocalStorage<BatchContext>();

export function runInBatch<T>(
  vehicles: Iterable<VehicleFacts>,
  installed: Map<string, InstalledDevice>,
  fn: () => Promise<T>
): Promise<T> {
  return storage.run({ vehicles: new Map([...vehicles].map((v) => [v.id, v])), installed }, fn);
}

/**
 * The device in each vehicle at each moment (`deviceIdsAt`), asking the
 * database only about a moment before the current tracker went in: a point
 * from a vehicle's present tracker is the common case and needs no query.
 */
export async function deviceIdsFor(
  prisma: Pick<PrismaClient, 'deviceAssignment'>,
  points: ReadonlyArray<{ vehicleId: string; at: Date }>
): Promise<Array<string | null>> {
  const installed = storage.getStore()?.installed;
  const answers: Array<string | null> = points.map((p) => {
    const now = installed?.get(p.vehicleId);
    return now && now.since <= p.at ? now.deviceId : null;
  });
  const unknown = points
    .map((p, index) => ({ ...p, index }))
    .filter(({ index }) => answers[index] === null);
  if (unknown.length === 0) return answers;
  const found = await deviceIdsAt(prisma, unknown);
  unknown.forEach(({ index }, i) => {
    answers[index] = found[i] ?? null;
  });
  return answers;
}

export async function vehicleFacts(
  prisma: Pick<PrismaClient, 'vehicle'>,
  vehicleIds: string[]
): Promise<Map<string, VehicleFacts>> {
  const known = storage.getStore()?.vehicles;
  const facts = new Map<string, VehicleFacts>();
  const missing: string[] = [];
  for (const id of new Set(vehicleIds)) {
    const hit = known?.get(id);
    if (hit) facts.set(id, hit);
    else missing.push(id);
  }
  if (missing.length > 0) {
    const rows = await prisma.vehicle.findMany({
      where: { id: { in: missing } },
      select: { id: true, organizationId: true, name: true, plateNumber: true, groupId: true },
    });
    for (const row of rows) facts.set(row.id, row);
  }
  return facts;
}
