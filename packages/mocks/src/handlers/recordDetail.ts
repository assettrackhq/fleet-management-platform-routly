import { http } from 'msw';
import { activities } from '../activity';
import { vehicles } from '../data';
import { getBase } from '../driving/fixtures';
import { filterFuelEvents } from '../operations';
import { getVehicleEvents } from '../planEvents';
import { json, problem } from './support';

/**
 * One activity or one event, for the record pages that replay the track
 * around it. Fuel fills and drains are events in the API, so `/v1/events/:id`
 * answers for them too, in the event shape.
 *
 * Registered after the list handlers: `/v1/activities/summary` and
 * `/v1/events/summary` would otherwise read as an id.
 */
const NAMED_EVENT_PATHS = new Set(['summary', 'trips', 'types', 'journal']);

/**
 * A violation from the Driving feed as the activity it is in the API (its id
 * is the activity's), so a violation outside any trip still opens its replay.
 */
function violationActivity(id: string) {
  for (const base of getBase()) {
    const violation = base.violations.find((row) => row.id === id);
    if (!violation) continue;
    const vehicle = vehicles.find((row) => row.id === base.vehicleId);
    const end = Date.parse(violation.begin) + violation.durationSec * 1000;
    return {
      id: violation.id,
      vehicleId: violation.vehicleId,
      driverId: violation.driverId,
      type: violation.criterion,
      begin: violation.begin,
      end: new Date(end).toISOString(),
      metrics: { value: violation.value, tier: violation.tier, weight: violation.weight },
      partition: '',
      category: null,
      comment: null,
      tags: [],
      severity: violation.severity,
      Driver:
        violation.driverId && base.driverName
          ? { id: violation.driverId, name: base.driverName }
          : null,
      Vehicle: vehicle
        ? { id: vehicle.id, name: vehicle.name, plateNumber: vehicle.plateNumber }
        : null,
    };
  }
  return null;
}

export const recordDetailHandlers = [
  http.get('*/v1/activities/:id', ({ params }) => {
    const activity = activities.find((row) => row.id === params.id);
    if (activity) return json(activity);
    const violation = violationActivity(String(params.id));
    return violation ? json(violation) : problem(404, 'Activity not found');
  }),
  http.get('*/v1/events/:id', ({ params }) => {
    // Named sub-resources, not ids: left to the handlers after this one.
    if (NAMED_EVENT_PATHS.has(String(params.id))) return undefined;
    const event = getVehicleEvents().find((row) => row.id === params.id);
    if (event) return json(event);
    const fuel = filterFuelEvents({}).find((row) => row.id === params.id);
    if (!fuel) return problem(404, 'Event not found');
    return json({
      id: fuel.id,
      vehicleId: fuel.vehicleId,
      type: fuel.type,
      timestamp: fuel.timestamp,
      endTimestamp: null,
      lat: fuel.lat,
      lon: fuel.lon,
      data: { ...fuel.data, volume: fuel.volume },
      createdAt: fuel.timestamp,
    });
  }),
];
