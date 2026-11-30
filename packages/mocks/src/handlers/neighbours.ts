import { http } from 'msw';
import { tripListRows, vehicleListRows } from './listRows';
import { json } from './support';

/** Where one id sits in an ordered list, as the API's neighbours routes answer. */
function neighboursIn(ids: string[], id: string) {
  const index = ids.indexOf(id);
  if (index < 0) return { previousId: null, nextId: null, position: null, total: ids.length };
  return {
    previousId: ids[index - 1] ?? null,
    nextId: ids[index + 1] ?? null,
    position: index + 1,
    total: ids.length,
  };
}

/** Previous/next for the full pages, over the same rows the demo lists return. */
export const neighbourHandlers = [
  http.get('*/v1/trips/:id/neighbours', ({ params, request }) =>
    json(
      neighboursIn(
        tripListRows(request).map((trip) => trip.id),
        String(params.id)
      )
    )
  ),
  http.get('*/v1/vehicles/:id/neighbours', ({ params, request }) =>
    json(
      neighboursIn(
        vehicleListRows(request).map((vehicle) => vehicle.id),
        String(params.id)
      )
    )
  ),
];
