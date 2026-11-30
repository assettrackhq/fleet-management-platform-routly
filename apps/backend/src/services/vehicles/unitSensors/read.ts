import type { Prisma } from '@prisma/client';
import type { FastifyInstance } from 'fastify';
import { notFound } from '../../../utils/httpErrors.js';
import {
  hasOwnSensors,
  MAPPING_ID_PREFIX,
  mappingRow,
  mappingSensors,
  SENSOR_ROW_SELECT,
  type SensorRow,
} from '../../sensors/unit/index.js';
import type { SensorVehicle } from './vehicle.js';

export function findUnitSensors(fastify: FastifyInstance, vehicleId: string) {
  return fastify.prisma.sensor.findMany({
    where: { vehicleId },
    orderBy: [{ type: 'asc' }, { index: 'asc' }],
  });
}

/** The unit's sensors as the resolver reads them: its own list (perhaps empty), or the shared mapping's. */
export async function currentSensorRows(
  fastify: FastifyInstance,
  vehicle: SensorVehicle
): Promise<SensorRow[]> {
  const rows = await fastify.prisma.sensor.findMany({
    where: { vehicleId: vehicle.id },
    select: SENSOR_ROW_SELECT,
  });
  if (hasOwnSensors({ ...vehicle, sensors: rows })) return rows;
  return ((await mappingSensors(fastify, vehicle)) ?? []).map(mappingRow);
}

/**
 * The stored id a write means. Call after the unit has its own rows, in the
 * same transaction: a `mapping:` id is then the row of that name.
 */
export async function storedSensorId(
  db: Prisma.TransactionClient,
  vehicleId: string,
  id: string
): Promise<string> {
  if (!id.startsWith(MAPPING_ID_PREFIX)) return id;
  const row = await db.sensor.findFirst({
    where: { vehicleId, name: id.slice(MAPPING_ID_PREFIX.length) },
    select: { id: true },
  });
  if (!row) notFound('Sensor not found');
  return row.id;
}
