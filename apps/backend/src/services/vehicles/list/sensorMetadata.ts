import type { FastifyInstance } from 'fastify';
import { sensorRowsByVehicle } from '../../sensors/statistics/units.js';

/** Resolve list columns from authoritative devices and sensor rows/shared mappings. */
export async function listSensorMetadata(fastify: FastifyInstance, vehicleIds: string[]) {
  const [units, devices] = await Promise.all([
    sensorRowsByVehicle(fastify, vehicleIds),
    fastify.prisma.deviceAssignment.findMany({
      where: { vehicleId: { in: vehicleIds }, endedAt: null },
      select: {
        vehicleId: true,
        device: { select: { deviceType: { select: { vendor: true, model: true } } } },
      },
    }),
  ]);
  const names = new Map(
    devices.map(({ vehicleId, device }) => [
      vehicleId,
      device.deviceType ? `${device.deviceType.vendor} ${device.deviceType.model}` : null,
    ])
  );
  return new Map(
    vehicleIds.map((id) => [
      id,
      {
        deviceType: names.get(id) ?? null,
        sensorCount: units.get(id)?.rows.length ?? 0,
      },
    ])
  );
}
