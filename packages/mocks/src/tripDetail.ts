import { vehicles } from './data';
import { logbook } from './timeline';
import { vehicleTrack } from './vehicleData';

/**
 * `GET /v1/trips/:id`: the logbook row as it is, with the vehicle's own track
 * over the trip's window — the one the replay and the live map draw, so the
 * page, its replay and the day it sits in tell one story. Null for an id the
 * logbook does not hold, which the API answers with a 404.
 */
export function tripDetail(tripId: string) {
  const trip = logbook.find((row) => row.id === tripId);
  const vehicle = trip && vehicles.find((candidate) => candidate.id === trip.vehicleId);
  if (!trip || !vehicle) return null;
  const answer = vehicleTrack(vehicle, { from: trip.startTime, to: trip.endTime });
  const track = (answer?.points ?? []).map(({ timestamp, lat, lon, speed, course }) => ({
    timestamp,
    lat,
    lon,
    speed,
    course,
  }));
  return { ...trip, expenses: [], track, totalExpenses: 0 };
}
