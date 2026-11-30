import type { PrismaClient } from '@prisma/client';
import type { FastifyBaseLogger, FastifyInstance } from 'fastify';
import { currentDeviceOf, withCurrentDevice } from '../devices/identity.js';
import { type SensorDefinitions, sensorDefinitionsSchema } from './definitions.js';
import { resolveUnitSensors, trackerTypeOf, type UnitSensorSource } from './unit/resolve.js';
import { SENSOR_ROW_SELECT } from './unit/select.js';
import { invalidateSensorTypes } from './unitTypes.js';

/** A whole fleet's resolved mappings, keyed by vehicle. */
export type MappingsByVehicle = Map<string, SensorDefinitions>;

/** What reading a unit's mapping needs — a report job has no full Fastify app. */
export interface SensorMappingDeps {
  prisma: PrismaClient;
  log?: FastifyBaseLogger;
}

const CACHE_KEY = 'sensor-definitions:v2';
/**
 * Long, because nothing here changes on its own: a mapping is edited by a
 * person, and the write path clears this the moment one is. The TTL is the
 * backstop for a write that happened somewhere else — another instance, a
 * migration, somebody in psql.
 */
const CACHE_TTL_SECONDS = 600;

/**
 * What each vehicle's sensor names mean.
 *
 * A unit with sensor rows (#110) is read from them alone — its list is the
 * whole answer, the ladder having been copied into it when it was made. A
 * unit without is resolved down the two rungs, as before:
 *
 * - the system mapping for its tracker family, which everyone starts with
 * - its organisation's overrides for that family
 *
 * Merged by sensor name, nearest wins — the same shape the analysis-profile
 * ladder uses, and for the same reason: overriding one sensor should not mean
 * restating the other forty.
 *
 * Read through the cache because ingestion asks for this on every webhook and
 * the answer changes about once a month. The mappings, the vehicles and
 * their sensor rows on a cold cache, nothing on a warm one; a sensor write
 * clears it.
 */
export async function resolveMappings(fastify: FastifyInstance): Promise<MappingsByVehicle> {
  const cached = await fastify.cache.getOrSet(
    CACHE_KEY,
    async () => {
      const [ladder, rows] = await Promise.all([
        loadMappingLadder(fastify),
        fastify.prisma.vehicle.findMany({
          where: { archivedAt: null },
          select: {
            id: true,
            organizationId: true,
            ...currentDeviceOf({ deviceType: { select: { protocol: true } } }),
            ownSensors: true,
            sensors: { select: SENSOR_ROW_SELECT },
          },
        }),
      ]);

      const vehicles = rows.map(withCurrentDevice);
      const resolved: Record<string, SensorDefinitions> = {};
      for (const vehicle of vehicles) {
        // A unit with sensor rows is read from them (#110); one without, from
        // the ladder below — the same merge as before the rows existed.
        const merged = resolveUnitSensors(
          vehicle,
          sharedDefinitionsFor(ladder, vehicle)
        ).definitions;

        if (Object.keys(merged).length > 0) resolved[vehicle.id] = merged;
      }

      return resolved;
    },
    CACHE_TTL_SECONDS
  );

  return new Map(Object.entries(cached));
}

/** The system and organisation rungs, by tracker family. */
export interface MappingLadder {
  system: Map<string, SensorDefinitions>;
  byOrg: Map<string, SensorDefinitions>;
}

export async function loadMappingLadder(fastify: SensorMappingDeps): Promise<MappingLadder> {
  const mappings = await fastify.prisma.sensorMapping.findMany({
    select: { organizationId: true, trackerType: true, definitions: true },
  });

  const system = new Map<string, SensorDefinitions>();
  const byOrg = new Map<string, SensorDefinitions>();
  for (const row of mappings) {
    const definitions = parse(fastify, row.definitions, row.trackerType);
    if (row.organizationId === null) system.set(row.trackerType, definitions);
    else byOrg.set(`${row.organizationId}:${row.trackerType}`, definitions);
  }
  return { system, byOrg };
}

/** One vehicle's open definitions on its shared mapping: the two rungs merged. */
export function sharedDefinitionsFor(
  ladder: MappingLadder,
  vehicle: { id: string; organizationId: string } & UnitSensorSource
): SensorDefinitions {
  const trackerType = trackerTypeOf(vehicle) ?? 'custom';

  return {
    ...ladder.system.get(trackerType),
    ...ladder.byOrg.get(`${vehicle.organizationId}:${trackerType}`),
  };
}

/** Drops the cache, so the next message reads what was just saved. */
export async function invalidateMappings(fastify: FastifyInstance): Promise<void> {
  await fastify.cache.delete(CACHE_KEY);
  await invalidateSensorTypes(fastify);
}

/**
 * A stored document, validated on the way out rather than trusted.
 *
 * It was validated on the way in, so this catches the row edited around the
 * API — and one bad document disables one mapping instead of stopping every
 * fleet's ingestion.
 */
function parse(fastify: SensorMappingDeps, value: unknown, source: string): SensorDefinitions {
  if (!value || typeof value !== 'object') return {};

  const parsed = sensorDefinitionsSchema.safeParse(value);
  if (!parsed.success) {
    fastify.log?.warn({ source, issues: parsed.error.issues }, 'Ignoring malformed sensor mapping');
    return {};
  }
  return parsed.data;
}
