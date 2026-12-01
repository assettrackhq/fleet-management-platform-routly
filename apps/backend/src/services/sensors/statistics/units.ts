import type { SensorChannel, SensorType } from '@routly/shared';
import { effectiveMappingConfig, planMappingSensors } from 'fleet-telematics-engine';
import {
  currentDeviceOf,
  deviceIdentitySelect,
  withDeviceIdentity,
} from '../../devices/identity.js';
import {
  loadMappingLadder,
  type MappingLadder,
  type SensorMappingDeps,
  sharedDefinitionsFor,
} from '../mappings.js';
import {
  hasOwnSensors,
  mappingRow,
  resolveUnitSensors,
  SENSOR_ROW_SELECT,
  type SensorRow,
} from '../unit/index.js';
import { BUILT_IN_CHANNELS } from './reading.js';

/** What reading a unit's sensors needs; a full Fastify app satisfies it. */
export type SensorUnitDeps = SensorMappingDeps;

export interface UnitSensors {
  ident: string | null;
  rows: SensorRow[];
  /**
   * The built-in fields ingest fills for the unit with no sensor row behind
   * them (#324): a unit on a shared mapping no sensor list can stand for still
   * reads its speed and mileage off the mapping. An own list fills a channel
   * only from a sensor, which `rows` already holds.
   */
  builtIn: SensorType[];
}

/** The built-in types a shared mapping fills, as ingest reads it: the default one when empty. */
function mappedBuiltIns(mapping: unknown): SensorType[] {
  const config = effectiveMappingConfig(mapping) as Partial<Record<SensorChannel, unknown>>;
  return (Object.entries(BUILT_IN_CHANNELS) as [SensorType, SensorChannel][])
    .filter(([, channel]) => Boolean(config[channel]))
    .map(([type]) => type);
}

/** Each unit's sensors as the resolver reads them: its own list, or its mapping's. */
export async function sensorRowsByVehicle(
  fastify: SensorUnitDeps,
  vehicleIds: string[]
): Promise<Map<string, UnitSensors>> {
  const vehicles = await fastify.prisma.vehicle
    .findMany({
      where: { id: { in: vehicleIds } },
      select: {
        ...currentDeviceOf({
          ...deviceIdentitySelect.select,
          deviceType: { select: { protocol: true } },
        }),
        id: true,
        organizationId: true,
        ownSensors: true,
        sensors: { select: SENSOR_ROW_SELECT },
      },
    })
    .then((rows) => rows.map(withDeviceIdentity));

  let ladder: MappingLadder | null = null;
  const out = new Map<string, UnitSensors>();
  for (const vehicle of vehicles) {
    if (hasOwnSensors(vehicle)) {
      out.set(vehicle.id, { ident: vehicle.ident, rows: vehicle.sensors, builtIn: [] });
      continue;
    }
    ladder ??= await loadMappingLadder(fastify);
    const definitions = sharedDefinitionsFor(ladder, vehicle);
    const shared = resolveUnitSensors(vehicle, definitions);
    const rows = (planMappingSensors(shared.config, definitions) ?? []).map(mappingRow);
    out.set(vehicle.id, {
      ident: vehicle.ident,
      rows,
      builtIn: mappedBuiltIns(shared.config),
    });
  }
  return out;
}
