import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import type { SensorDraft } from 'fleet-telematics-ingest';
import {
  planMappingSensors,
  resolveUnitSensors,
  type UnitSensorSource,
} from 'fleet-telematics-ingest';
import { invalidateMappings, loadMappingLadder, sharedDefinitionsFor } from '../mappings.js';

type UnitVehicle = { id: string; organizationId: string; ownSensors: boolean } & UnitSensorSource;

/** Both caches a unit's sensors feed: ingest's device index and the definitions. */
export async function invalidateUnitSensors(fastify: FastifyInstance): Promise<void> {
  await Promise.all([fastify.cache.delete('device-index:v2'), invalidateMappings(fastify)]);
}

/**
 * The list a unit on the shared mapping reads, written as sensors but not
 * stored: what the Sensors section shows until someone edits the unit, and
 * what that first edit stores. Null when no list reads exactly what the
 * mapping reads.
 */
export async function mappingSensors(
  fastify: FastifyInstance,
  vehicle: UnitVehicle
): Promise<SensorDraft[] | null> {
  const ladder = await loadMappingLadder(fastify);
  const shared = resolveUnitSensors(vehicle, sharedDefinitionsFor(ladder, vehicle));
  return planMappingSensors(shared.config, shared.definitions);
}

/**
 * Gives a unit on the shared mapping its own sensor list (#110), inside the
 * transaction of its first sensor write. Never on a read: a unit nobody
 * edited stays on the shared mapping, so a change to that mapping keeps
 * reaching it. Because it runs in the write's transaction, a write that then
 * fails — a sensor that is not there, a table that does not interpolate, a
 * duplicate name — rolls the rows back with it and the unit stays on the
 * mapping (#193). The write itself marks the list the unit's own
 * (`markOwnSensors`), which is what keeps an emptied list empty.
 *
 * Idempotent: a unit with a list is left alone, and two requests racing each
 * other insert one list, the second skipping on the unique name. A unit whose
 * mapping cannot be written as a list without changing a reading is left on
 * the mapping and logged; it keeps reading exactly what it did.
 *
 * Clears no cache: the write does that once it has committed.
 *
 * @returns `own` when the unit has its own list now, perhaps an empty one;
 *   `refused` when it stays on its mapping
 */
export async function materializeUnitSensors(
  fastify: FastifyInstance,
  tx: Prisma.TransactionClient,
  vehicle: UnitVehicle & { ownSensors: boolean }
): Promise<'own' | 'refused'> {
  if (vehicle.ownSensors) return 'own';
  const existing = await tx.sensor.count({ where: { vehicleId: vehicle.id } });
  if (existing > 0) return 'own';

  const drafts = await mappingSensors(fastify, vehicle);
  if (!drafts) {
    fastify.log.warn(
      { vehicleId: vehicle.id },
      'Sensor mapping cannot be written as a sensor list without changing a reading; left on the mapping'
    );
    return 'refused';
  }
  if (drafts.length === 0) return 'own';

  await tx.sensor.createMany({
    data: drafts.map(({ validator: _validator, ...draft }) => ({
      ...draft,
      organizationId: vehicle.organizationId,
      vehicleId: vehicle.id,
      calculationTable: draft.calculationTable,
      config: draft.config as Prisma.InputJsonValue,
    })),
    skipDuplicates: true,
  });
  return 'own';
}
