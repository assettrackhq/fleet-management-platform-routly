import { buildFuelRow } from '../../../services/fuel/aggregation.js';
import type { FuelOverviewRow } from '../../../services/fuel/types.js';
import {
  computeFuelConsumed,
  resolveDistanceKm,
  resolveFuelQuality,
} from '../../../services/fuel/utils.js';
import type { SensorRow } from '../../../services/sensors/unit/index.js';

export function buildVehicleRows(
  vehicles: Array<{
    device?: { deviceType?: { protocol: string | null } | null } | null;
    id: string;
    name: string;
    ident: string | null;
    driverId: string | null;
    groupId: string | null;
    sensors?: SensorRow[];
    fuelTankVolume: number | null;
  }>,
  statsByVehicle: Map<
    string,
    {
      fuel_consumed?: number;
      first_fuel?: number;
      last_fuel?: number;
      distance?: number;
      avg_fuel?: number;
      fuel_points?: number;
    }
  >,
  countsByVehicle: Map<string, { fill: number; drain: number; sudden: number }>,
  pricePerLiter: number,
  tripDistanceByVehicle: Map<string, number>
): FuelOverviewRow[] {
  return vehicles.map((v) => {
    const stats = statsByVehicle.get(v.id);
    const counts = countsByVehicle.get(v.id) ?? { fill: 0, drain: 0, sudden: 0 };
    return buildFuelRow({
      groupKey: v.id,
      groupLabel: v.name,
      vehicleId: v.id,
      driverId: v.driverId,
      groupId: v.groupId,
      fuelConsumed: computeFuelConsumed(stats ?? undefined),
      distance: resolveDistanceKm(stats?.distance, tripDistanceByVehicle.get(v.id)),
      avgFuelLevel: stats?.avg_fuel ?? null,
      pricePerLiter,
      fillCount: counts.fill,
      drainCount: counts.drain,
      suddenDrainCount: counts.sudden,
      quality: resolveFuelQuality(v, stats ?? undefined),
    });
  });
}
