import { http } from 'msw';
import { paginate } from '../data';
import { geofenceEvents, geofenceGroups, geofences, geofenceVisits } from '../operations';
import { getVehicleEvents } from '../planEvents';
import { json, pg, qp, range } from './support';

export const eventHandlers = [
  // --- Events --------------------------------------------------------------
  // The filters are real. If they were ignored, the timeline's type
  // picker and every period chip above a feed would change nothing in the demo —
  // the one place where somebody is deciding whether the feature works.
  http.get('*/v1/events', ({ request }) => {
    const types = qp(request, 'types')?.split(',').filter(Boolean);
    const type = qp(request, 'type');
    const vehicleId = qp(request, 'vehicleId');
    const { from, to } = range(request);

    const rows = getVehicleEvents()
      .filter((e) => (vehicleId ? e.vehicleId === vehicleId : true))
      .filter((e) => (type ? e.type === type : true))
      .filter((e) => (types?.length ? types.includes(e.type) : true))
      .filter((e) => (from ? e.timestamp >= from : true))
      .filter((e) => (to ? e.timestamp <= to : true))
      .sort((a, b) => b.timestamp.localeCompare(a.timestamp));

    return json(paginate(rows, pg(request).page, pg(request).limit));
  }),
  http.get('*/v1/events/summary', ({ request }) => {
    const { from, to } = range(request);
    const summary: Record<string, number> = {};
    for (const e of getVehicleEvents()) summary[e.type] = (summary[e.type] ?? 0) + 1;
    return json({
      summary,
      total: getVehicleEvents().length,
      period: { from: from || null, to: to || null },
    });
  }),
];

export const geofenceHandlers = [
  // --- Geofences -----------------------------------------------------------
  http.get('*/v1/geofences/groups', () => json({ data: geofenceGroups })),
  http.get('*/v1/geofences/:id/events', ({ params, request }) =>
    json(paginate(geofenceEvents(String(params.id)), pg(request).page, pg(request).limit))
  ),
  http.get('*/v1/geofences/:id/visits', ({ params }) => json(geofenceVisits(String(params.id)))),
  http.get('*/v1/geofences/:id', ({ params }) => {
    const g = geofences.find((x) => x.id === params.id) ?? geofences[0];
    return json({ ...g, vehicles: [] });
  }),
  http.get('*/v1/geofences', ({ request }) =>
    json(paginate(geofences, pg(request).page, pg(request).limit))
  ),
];
