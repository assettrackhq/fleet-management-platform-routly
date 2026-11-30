import type { PrismaClient } from '@prisma/client';
import { TRIP_WHERE } from '../trips/tripShape.js';

/**
 * Kilometres driven per vehicle in the window, taken from the trip log.
 *
 * Fuel analytics measures distance as `max(mileage) - min(mileage)` — the
 * tracker's own odometer. Plenty of devices never report one: every row then
 * reads 0 km, which makes L/100 km and cost per kilometre impossible to
 * compute, so the whole screen shows em-dashes beside a real litres figure.
 *
 * Trips already carry a distance the calculator integrated from GPS, so they
 * are the natural fallback. A trip counts towards the window it started in,
 * which is also how the trip logbook filters.
 */
export async function getTripDistanceByVehicle(
  prisma: PrismaClient,
  vehicleIds: string[],
  from: Date,
  to: Date
): Promise<Map<string, number>> {
  if (vehicleIds.length === 0) return new Map();

  const rows = await prisma.activity.groupBy({
    by: ['vehicleId'],
    where: { ...TRIP_WHERE, vehicleId: { in: vehicleIds }, begin: { gte: from, lte: to } },
    _sum: { distanceM: true },
  });

  return new Map(rows.map((r) => [r.vehicleId, (r._sum.distanceM ?? 0) / 1000]));
}
