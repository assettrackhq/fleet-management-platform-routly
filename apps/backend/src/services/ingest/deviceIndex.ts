import type { FastifyInstance } from 'fastify';
import { withCurrentDevice } from '../devices/identity.js';
import { loadMappingLadder, sharedDefinitionsFor } from '../sensors/mappings.js';
import { resolveUnitSensors, SENSOR_ROW_SELECT } from '../sensors/unit/index.js';
import { resolveDeviceFuel } from './deviceFuel.js';
import type { DeviceIndex, DeviceIndexEntry } from './deviceIndex.types.js';
import { resolveDeviceTrip } from './deviceTrip.js';

export { syncVehicleIdents } from './deviceIdents.js';
export type { DeviceIndex, DeviceIndexEntry } from './deviceIndex.types.js';

export async function getDeviceIndex(fastify: FastifyInstance): Promise<DeviceIndex> {
  const entries = await fastify.cache.getOrSet(
    'device-index:v2',
    async () => {
      const rows = await fastify.prisma.vehicle.findMany({
        select: {
          id: true,
          organizationId: true,
          name: true,
          plateNumber: true,
          groupId: true,
          deviceAssignments: {
            where: { endedAt: null },
            take: 1,
            select: {
              beganAt: true,
              device: {
                select: {
                  id: true,
                  providerDeviceId: true,
                  provider: true,
                  ident: true,
                  deviceType: { select: { protocol: true } },
                },
              },
            },
          },
          ownSensors: true,
          fuelTankVolume: true,
          initialMileage: true,
          speedLimit: true,
          assetClass: true,
          // Loaded with the index, which is cached: a unit's sensors cost
          // nothing per message, and a sensor write clears the cache.
          sensors: { select: SENSOR_ROW_SELECT },
        },
        where: { archivedAt: null },
      });
      const sinceOf = new Map(rows.map((row) => [row.id, row.deviceAssignments[0]?.beganAt]));
      const vehicles = rows.map(withCurrentDevice);
      const ladder = await loadMappingLadder(fastify);
      const units = new Map(
        vehicles.map((v) => [v.id, resolveUnitSensors(v, sharedDefinitionsFor(ladder, v))])
      );
      const [fuelByVehicle, tripByVehicle] = await Promise.all([
        resolveDeviceFuel(fastify, vehicles),
        resolveDeviceTrip(
          fastify,
          vehicles.map((v) => ({
            ...v,
            definitions: units.get(v.id)!.definitions,
            fromSensors: units.get(v.id)!.fromSensors,
          }))
        ),
      ]);
      return vehicles.map((vehicle) => {
        const unit = units.get(vehicle.id)!;
        const { fuelDefinitions, ...fuel } = fuelByVehicle.get(vehicle.id) ?? {};
        const { tripDefinitions, ...trip } = tripByVehicle.get(vehicle.id) ?? {};
        // Definitions travel when something reads them: a rule's validator,
        // a second tank summed into the level, or a sensor trips read.
        const carryDefinitions =
          unit.rules.length > 0 || fuel.fuelTanks !== undefined || trip.tripSensors !== undefined;
        return {
          deviceId: vehicle.device?.providerDeviceId ?? null,
          ident: vehicle.device?.ident ?? null,
          vehicleId: vehicle.id,
          organizationId: vehicle.organizationId,
          vehicle: {
            name: vehicle.name,
            plateNumber: vehicle.plateNumber,
            groupId: vehicle.groupId,
          },
          ...(vehicle.device && sinceOf.get(vehicle.id)
            ? {
                installed: {
                  deviceId: vehicle.device.id,
                  since: sinceOf.get(vehicle.id)!.toISOString(),
                },
              }
            : {}),
          channelConfig: unit.config,
          fromSensors: unit.fromSensors,
          ...(unit.rules.length > 0 ? { rules: unit.rules } : {}),
          ...(carryDefinitions
            ? { definitions: tripDefinitions ?? fuelDefinitions ?? unit.definitions }
            : {}),
          ...fuel,
          ...trip,
          fuelTankVolume: vehicle.fuelTankVolume,
          initialMileage: vehicle.initialMileage,
          speedLimit: vehicle.speedLimit,
          provider: vehicle.device?.provider ?? null,
        };
      });
    },
    60
  );
  const byDeviceId = new Map<string, DeviceIndexEntry>();
  const byIdent = new Map<string, DeviceIndexEntry>();

  for (const entry of entries) {
    if (entry.deviceId) {
      byDeviceId.set(entry.deviceId, entry);
    }
    if (entry.ident) {
      byIdent.set(entry.ident, entry);
    }
  }

  return { byDeviceId, byIdent };
}

export { channelConfigsByVehicle } from './channelConfigs.js';
