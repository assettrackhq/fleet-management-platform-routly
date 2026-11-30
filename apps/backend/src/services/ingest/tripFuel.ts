import type { Event } from '../../types/index.js';

/**
 * Litres a trip burnt, as EcoDrivingCalculator measured them on its TRIP_END:
 * the tank's start-to-end drop with any refuel on the way added back. Null when
 * the vehicle has no fuel sensor or too few readings to trust the figure.
 */
export function tripFuelUsed(tripEnd: Pick<Event, 'ecoBreakdown'>): number | null {
  return tripEnd.ecoBreakdown?.metrics.fuelConsumedLiters ?? null;
}
