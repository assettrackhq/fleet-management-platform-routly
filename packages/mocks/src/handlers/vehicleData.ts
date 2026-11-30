import { HttpResponse, http } from 'msw';
import { vehicles } from '../data';
import { vehicleMessages, vehicleSeries, vehicleState } from '../vehicleData';
import { json, qp, qpList } from './support';

/** A vehicle's live state, message log and sensor series, each for that vehicle only. */

const notFound = () => new HttpResponse(null, { status: 404 });
const find = (id: unknown) => vehicles.find((vehicle) => vehicle.id === id);

/** The API's 400 for a broken rule, as the problem body the client reads. */
function answer<T extends Record<string, unknown>>(
  result: { ok: true; body: T } | { ok: false; status: 400; error: string }
) {
  return result.ok
    ? json(result.body)
    : json({ title: 'Bad Request', detail: result.error, status: 400 }, { status: 400 });
}

export const vehicleDataHandlers = [
  http.get('*/v1/vehicles/:id/state', ({ params }) => {
    const vehicle = find(params.id);
    return vehicle ? json(vehicleState(vehicle)) : notFound();
  }),
  http.get('*/v1/vehicles/:id/messages', ({ params, request }) => {
    const vehicle = find(params.id);
    if (!vehicle) return notFound();
    return answer(
      vehicleMessages(vehicle, {
        from: qp(request, 'from'),
        to: qp(request, 'to'),
        cursor: qp(request, 'cursor'),
        limit: qp(request, 'limit'),
        params: qpList(request, 'params'),
        where: qp(request, 'where'),
      })
    );
  }),
  http.get('*/v1/vehicles/:id/series', ({ params, request }) => {
    const vehicle = find(params.id);
    if (!vehicle) return notFound();
    return answer(
      vehicleSeries(vehicle, {
        keys: qpList(request, 'keys'),
        from: qp(request, 'from'),
        to: qp(request, 'to'),
        bucket: qp(request, 'bucket'),
      })
    );
  }),
];
