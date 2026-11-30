import type { FastifyInstance } from 'fastify';
import type { SensorConfig } from '../../types/index.js';
import { getDeviceIndex } from './deviceIndex.js';

/**
 * Each active unit's channels as ingest resolves them (#110), by vehicle id —
 * for the live readers, which have to agree with what ingest normalized and
 * would otherwise load every unit's sensors again per update.
 */
export async function channelConfigsByVehicle(
  fastify: FastifyInstance
): Promise<Map<string, SensorConfig>> {
  const index = await getDeviceIndex(fastify);
  const byVehicle = new Map<string, SensorConfig>();
  for (const entry of [...index.byDeviceId.values(), ...index.byIdent.values()]) {
    byVehicle.set(entry.vehicleId, entry.channelConfig);
  }
  return byVehicle;
}
