import type { Sensor } from '@prisma/client';
import { CHANNEL_NAMES } from '@routly/shared';
import type { FastifyInstance } from 'fastify';
import { channelOf, invalidateUnitSensors } from '../../../services/sensors/unit/index.js';
import { invalidateFleetListCache } from '../cache.js';

export async function afterSensorWrite(fastify: FastifyInstance) {
  await invalidateUnitSensors(fastify);
  await invalidateFleetListCache(fastify);
}

/** A row as the API answers it, with the channel it fills. */
export function presentSensor(sensor: Sensor) {
  const channel = channelOf(sensor);
  return {
    ...sensor,
    calculationTable: Array.isArray(sensor.calculationTable) ? sensor.calculationTable : [],
    config: (sensor.config ?? {}) as Record<string, unknown>,
    channel: channel ? CHANNEL_NAMES[channel] : null,
    createdAt: sensor.createdAt.toISOString(),
    updatedAt: sensor.updatedAt.toISOString(),
  };
}
