import { http } from 'msw';
import { keysetPage, tripsSummary } from '../data';
import { tripSensorStats } from '../sensorStatRows';
import { tripDetail } from '../tripDetail';
import { directoryHandlers } from './fleetDirectory';
import { eventHandlers, geofenceHandlers } from './fleetEvents';
import { vehicleHandlers } from './fleetVehicles';
import { TRIP_SORTS, tripListRows, tripsMatching, withTripScores } from './listRows';
import { json, keyset, problem, qp, qpBool } from './support';

/** Vehicles, drivers, groups, events, geofences and trips. */

export const fleetHandlers = [
  ...vehicleHandlers,
  ...directoryHandlers,
  ...eventHandlers,
  ...geofenceHandlers,

  // --- Trips ---------------------------------------------------------------
  // Over the rows the list answers, so the logbook footer totals what it lists.
  http.get('*/v1/trips/summary', ({ request }) =>
    json(tripsSummary(tripsMatching(request, { singleType: false })))
  ),
  http.get('*/v1/trips/:id', ({ params, request }) => {
    // A named route, not an id: the download is answered by the fallback.
    if (params.id === 'export') return undefined;
    const detail = tripDetail(String(params.id));
    // The same statistics the list answers for this trip (#269).
    return detail ? json(tripSensorStats(request, [detail])[0]) : problem(404, 'Trip not found');
  }),
  http.get('*/v1/trips', ({ request }) => {
    const sort = qp(request, 'sort');
    if (sort && !(TRIP_SORTS as readonly string[]).includes(sort)) {
      return problem(400, `sort must be one of ${TRIP_SORTS.join(', ')}`);
    }
    const { cursor, limit } = keyset(request);
    const page = keysetPage(tripListRows(request), cursor, limit);
    const scored = qpBool(request, 'withDrivingScore') ? withTripScores(page.data) : page.data;
    return json({ ...page, data: tripSensorStats(request, scored) });
  }),
];
