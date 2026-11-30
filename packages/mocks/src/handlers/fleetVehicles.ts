import { HttpResponse, http } from 'msw';
import { paginate, vehicles } from '../data';
import { withIdentity } from '../data/deviceIdentity';
import { fleetSummary } from '../live';
import { getVehicleEvents } from '../planEvents';
import { vehicleDevice, vehicleTrack } from '../vehicleData';
import { vehicleListRows } from './listRows';
import { json, pg, problem, qp, range } from './support';
import { trackBeforePlan } from './trackBeforePlan';

export const vehicleHandlers = [
  // --- Vehicles ------------------------------------------------------------
  http.get('*/v1/vehicles/summary', () => json(fleetSummary())),
  http.get('*/v1/vehicles/:id/track', ({ params, request }) => {
    const vehicle = vehicles.find((v) => v.id === params.id);
    const window = range(request);
    const planned = vehicle ? vehicleTrack(vehicle, window) : null;
    if (planned) return json(planned);
    return json(trackBeforePlan(String(params.id), window, vehicle?.lastPosition ?? null));
  }),
  // The period too: the timeline asks for the same window as its activities,
  // and without it events from days ago sat among the last 24 hours.
  http.get('*/v1/vehicles/:id/events', ({ params, request }) => {
    // The API caps a page at 100; the timeline once asked for 200 and got a
    // 400 everywhere but here.
    if (pg(request).limit > 100) return problem(400, 'limit must be at most 100');
    const { from, to } = range(request);
    const type = qp(request, 'type');
    const rows = getVehicleEvents()
      .filter((e) => e.vehicleId === params.id && (!type || e.type === type))
      .filter((e) => (from ? e.timestamp >= from : true))
      .filter((e) => (to ? e.timestamp <= to : true))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));
    return json(paginate(rows, pg(request).page, pg(request).limit));
  }),
  http.get('*/v1/vehicles/:id', ({ params }) => {
    const v = vehicles.find((x) => x.id === params.id);
    return v
      ? json({
          ...withIdentity(v),
          recentEvents: getVehicleEvents()
            .filter((e) => e.vehicleId === v.id)
            .slice(0, 10),
          device: vehicleDevice(v),
          createdBy: null,
        })
      : new HttpResponse(null, { status: 404 });
  }),
  http.get('*/v1/vehicles', ({ request }) => {
    const { page, limit } = pg(request);
    return json(paginate(vehicleListRows(request), page, limit));
  }),
];
