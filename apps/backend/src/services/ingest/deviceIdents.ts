import type { FastifyInstance } from 'fastify';
import type { DeviceIndex } from './deviceIndex.types.js';

export async function syncVehicleIdents(
  fastify: FastifyInstance,
  deviceIndex: DeviceIndex,
  messages: Array<{ deviceId?: string; ident?: string }>
): Promise<number> {
  const updates: Array<{ vehicleId: string; ident: string }> = [];
  const seenVehicles = new Set<string>();

  for (const msg of messages) {
    const deviceId = msg.deviceId;
    const ident = msg.ident;

    if (!deviceId || !ident) continue;

    const entry = deviceIndex.byDeviceId.get(deviceId);
    if (!entry) continue;
    if (entry.ident) continue;

    if (seenVehicles.has(entry.vehicleId)) continue;
    seenVehicles.add(entry.vehicleId);

    updates.push({ vehicleId: entry.vehicleId, ident });
  }

  if (updates.length === 0) return 0;

  const updatePromises = updates.map(({ vehicleId, ident }) =>
    fastify.prisma.device
      .updateMany({
        where: { ident: null, assignments: { some: { vehicleId, endedAt: null } } },
        data: { ident },
      })
      .then(() => ({ vehicleId, ident, success: true }))
      .catch((error) => ({ vehicleId, ident, success: false, error }))
  );

  const results = await Promise.allSettled(updatePromises);
  let updated = 0;

  for (const result of results) {
    if (result.status === 'fulfilled') {
      const value = result.value;
      if (value.success) {
        updated++;
        fastify.log.info(
          { vehicleId: value.vehicleId, ident: value.ident },
          'Auto-synced vehicle ident from telemetry'
        );
      } else {
        const errorValue = value as {
          vehicleId: string;
          ident: string;
          success: false;
          error: unknown;
        };
        fastify.log.warn(
          { vehicleId: errorValue.vehicleId, ident: errorValue.ident, error: errorValue.error },
          'Failed to auto-sync vehicle ident'
        );
      }
    }
  }

  if (updated > 0) {
    await fastify.cache.delete('device-index:v2');
  }

  return updated;
}
