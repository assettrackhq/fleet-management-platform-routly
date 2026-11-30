import { HttpResponse, http } from 'msw';
import {
  accumulators,
  activitySummary,
  filterActivities,
  filterDriverAssignments,
} from '../activity';
import { keysetPage, paginate } from '../data';
import {
  type AlertStatus,
  type DemoAlert,
  fleetLive,
  getAlerts,
  kpiCards,
  kpiLayout,
} from '../live';
import { bound, json, keyset, pg, qp, qpList } from './support';

/** The live map, alerts, KPI cards and the activity feed. */

/** The filters `/v1/activities` and `/v1/driver-assignments` share with the API. */
const activityFilter = (request: Request) => ({
  vehicleId: qp(request, 'vehicleId'),
  driverId: qp(request, 'driverId'),
  types: qpList(request, 'types'),
  from: bound(qp(request, 'from'), 'from'),
  to: bound(qp(request, 'to'), 'to'),
  active: qp(request, 'active') === 'true',
});

/** Who the demo signs an acknowledgement with — the same name the seed used. */
const DEMO_OPERATOR = 'Anna Kowalska';

export const realtimeHandlers = [
  // The screens the wildcards below would answer with nothing. An empty list
  // is a worse demo than an error: it reads as a feature that does not exist
  // rather than one nobody has configured. See `live.ts`.
  http.get('*/v1/fleet/live', ({ request }) => {
    const limit = qp(request, 'limit');
    return json(
      fleetLive({
        status: qp(request, 'status'),
        states: qpList(request, 'state'),
        limit: limit ? Number(limit) : undefined,
        // One vehicle's page asks for one vehicle; ignoring this gave every
        // page the first vehicle's live state.
        vehicleIds: qpList(request, 'vehicleIds'),
      })
    );
  }),
  http.get('*/v1/alerts', ({ request }) => {
    const { cursor, limit } = keyset(request);
    const params = new URL(request.url).searchParams;
    const list = (key: string) => params.get(key)?.split(',').filter(Boolean) ?? [];
    const state = params.get('state');
    const status = params.get('status');
    const from = bound(params.get('from'), 'from');
    const to = bound(params.get('to'), 'to');
    const q = params.get('q')?.trim().toLowerCase();
    const [severities, types, vehicleIds] = [list('severity'), list('type'), list('vehicleId')];

    // The same two layers as the API: the scope decides what the filter menus
    // offer, the refinements narrow the rows.
    const inWindow = (alert: DemoAlert) =>
      (!from || alert.timestamp >= from) && (!to || alert.timestamp <= to);
    const matches = (alert: DemoAlert) =>
      (!severities.length || severities.includes(alert.severity)) &&
      (!types.length || types.includes(alert.type)) &&
      (!vehicleIds.length || vehicleIds.includes(alert.vehicleId)) &&
      (!q ||
        [alert.title, alert.message, alert.Vehicle.name, alert.Vehicle.plateNumber ?? ''].some(
          (text) => text.toLowerCase().includes(q)
        ));
    const inState = (alert: DemoAlert) =>
      status
        ? alert.status === status
        : state === 'open'
          ? alert.status !== 'RESOLVED'
          : state === 'resolved'
            ? alert.status === 'RESOLVED'
            : true;

    const alerts = getAlerts();
    const scope = alerts.filter((alert) => inWindow(alert) && inState(alert));
    const tally = (rows: DemoAlert[], key: 'severity' | 'type' | 'status') =>
      rows.reduce<Record<string, number>>((counts, alert) => {
        counts[alert[key]] = (counts[alert[key]] ?? 0) + 1;
        return counts;
      }, {});

    return json({
      ...keysetPage(
        // The demo signs with a name already; the API resolves its user id to one.
        scope
          .filter(matches)
          .map((alert) => ({ ...alert, acknowledgedByName: alert.acknowledgedBy })),
        cursor,
        limit
      ),
      counts: tally(
        alerts.filter((alert) => inWindow(alert) && matches(alert)),
        'status'
      ),
      facets: { severity: tally(scope, 'severity'), type: tally(scope, 'type') },
    });
  }),
  // The demo answers every other PATCH with `{ success: true }` and forgets it,
  // which is fine for a form nobody re-reads. It is not fine here: the whole
  // point of the alerts screen is that acknowledging moves the row to the next
  // tab and drops the count, so a demo that leaves it in place shows the
  // gesture and hides the workflow — and now that the screen can acknowledge
  // nine rows at once, it hid it nine times over.
  http.patch('*/v1/alerts/:id', async ({ params, request }) => {
    const alert = getAlerts().find((row) => row.id === params.id);
    if (!alert) return new HttpResponse(null, { status: 404 });

    const { status } = (await request.json()) as { status: AlertStatus };
    const stamp = new Date().toISOString();
    alert.status = status;
    if (status === 'ACKNOWLEDGED' || status === 'RESOLVED') {
      alert.acknowledgedAt ??= stamp;
      alert.acknowledgedBy ??= DEMO_OPERATOR;
    }
    if (status === 'RESOLVED') {
      alert.resolvedAt = stamp;
      alert.resolvedBy = DEMO_OPERATOR;
    }
    return json(alert);
  }),
  http.get('*/v1/kpi-cards', () => json({ data: kpiCards, layout: kpiLayout })),
  http.get('*/v1/activities/summary', ({ request }) =>
    json(activitySummary(activityFilter(request)))
  ),
  http.get('*/v1/activities', ({ request }) => {
    const { page, limit } = pg(request);
    return json(paginate(filterActivities(activityFilter(request)), page, limit));
  }),
  http.get('*/v1/driver-assignments', ({ request }) =>
    json(
      paginate(
        filterDriverAssignments(activityFilter(request)),
        pg(request).page,
        pg(request).limit
      )
    )
  ),
  http.get('*/v1/vehicles/:id/accumulators', ({ params }) => json(accumulators(String(params.id)))),
];
