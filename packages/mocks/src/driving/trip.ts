import { logbook } from '../timeline';
import { breakdown, costOf, getBase, levelOf, scoreOf } from './fixtures';

/**
 * One trip's Driving Score (`GET /v1/trips/:id/driving-score`): the trip's
 * own mileage against the violations that happened in it, scored with the
 * same arithmetic as the rollups. Null for an id the logbook does not hold.
 */
export function tripDrivingScore(tripId: string) {
  const trip = logbook.find((t) => t.id === tripId);
  if (!trip) return null;
  const violations = getBase()
    .filter((b) => b.vehicleId === trip.vehicleId)
    .flatMap((b) => b.violations)
    .filter((v) => v.tripId === trip.id);
  const cost = violations.reduce((sum, v) => sum + costOf(v), 0);
  const score = scoreOf(trip.distance, cost);
  return {
    tripId: trip.id,
    vehicleId: trip.vehicleId,
    driverId: 'driverId' in trip ? trip.driverId : null,
    distanceKm: trip.distance,
    durationSec: trip.duration,
    violations: violations.length,
    cost,
    score,
    level: levelOf(score),
    criteria: breakdown(violations),
  };
}
