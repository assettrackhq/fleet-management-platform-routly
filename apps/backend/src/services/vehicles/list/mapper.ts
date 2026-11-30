import { createEmptyAggregate, type EventAggregate } from '../eventAggregates.js';
import type { LatestPosition, TelemetryStats, VehicleWithRelations } from './types.js';

/**
 * One fleet-list row: the vehicle, its last known position in the list
 * shape (fuel 0 reads as "no reading"), and the day's stats beside it.
 */
export function toListRow(
  vehicle: VehicleWithRelations,
  position: LatestPosition | null,
  stats: TelemetryStats | null,
  eventStats: EventAggregate | undefined
) {
  const events = eventStats ?? createEmptyAggregate();

  const fuelUsed =
    stats?.fuel_consumed && stats.fuel_consumed > 0
      ? Math.round(stats.fuel_consumed * 10) / 10
      : stats && stats.first_fuel > 0 && stats.last_fuel > 0
        ? Math.max(0, Math.round((stats.first_fuel - stats.last_fuel) * 10) / 10)
        : 0;

  return {
    ...vehicle,
    lastPosition: position
      ? {
          lat: position.lat,
          lon: position.lon,
          speed: position.speed,
          course: position.course,
          timestamp: position.timestamp,
          ignition: vehicle.assetClass === 'UNPOWERED' ? null : position.ignition === 1,
          fuelLevel:
            position.fuel_level != null && position.fuel_level > 0 ? position.fuel_level : null,
        }
      : null,
    todayStats: {
      distance: events.distance,
      maxSpeed: stats ? stats.max_speed : 0,
      avgSpeed: stats ? Math.round(stats.avg_speed * 10) / 10 : 0,
      points: stats ? stats.points : 0,
      trips: events.trips,
      speedingCount: events.speedingCount,
      harshCount: events.harshCount,
      idleMinutes: events.idleMinutes,
      fuelUsed,
    },
  };
}
