import { http } from 'msw';
import { analysisProfileHandlers } from '../analysisProfiles';
import { dispatchDeliveries, keysetPage, paginate, webhookSubscriptions } from '../data';
import { ecoDrivers, ecoFleet, ecoTrips, ecoVehicles } from '../eco';
import { fuelModuleHandlers } from '../fuelModule';
import {
  adminUsers,
  auditActions,
  branding,
  filterFuelEvents,
  fleetHealth,
  fuelOverview,
  fuelQuality,
  fuelSettings,
  fuelTimeseries,
  grantsByUser,
  grantUsers,
  moduleSettings,
  notifications,
  retentionInfo,
  statusSettings,
  trackerPresets,
  unreadCount,
  vehiclesInScope,
} from '../operations';
import { profileInheritanceHandlers } from '../profileInheritance';
import { generateReportResponse } from '../reports';
import { drivingHandlers } from './driving';
import { orderFuelEvents } from './fuelEventOrder';
import { reportTemplateHandlers } from './reportTemplates';
import { json, keyset, pg, problem, qp, qpList, range } from './support';

/** Fuel, eco-driving analytics, reports, notifications and the admin screens. */

const scopeOf = (request: Request) => ({
  vehicleId: qp(request, 'vehicleId'),
  driverId: qp(request, 'driverId'),
  groupId: qp(request, 'groupId'),
});

export const operationsHandlers = [
  // --- Fuel ----------------------------------------------------------------
  http.get('*/v1/fuel/overview', ({ request }) => {
    const { from, to } = range(request);
    return json(fuelOverview(qp(request, 'groupBy') ?? 'vehicle', from, to, scopeOf(request)));
  }),
  http.get('*/v1/fuel/events', ({ request }) => {
    const minVolume = Number(qp(request, 'minVolume'));
    const rows = orderFuelEvents(
      filterFuelEvents({
        ...range(request),
        type: qp(request, 'type'),
        vehicleIds: vehiclesInScope(scopeOf(request)),
        minVolume: Number.isFinite(minVolume) ? minVolume : null,
        suddenOnly: qp(request, 'suddenOnly') === 'true',
      }),
      qp(request, 'sort') ?? 'timestamp',
      qp(request, 'dir') ?? 'desc'
    );
    return json(paginate(rows, pg(request).page, pg(request).limit));
  }),
  // `vehicleId` is required by the API, which answers 400 without it and an
  // empty series for a vehicle it does not know — never another vehicle's.
  http.get('*/v1/fuel/timeseries', ({ request }) => {
    const { from, to } = range(request);
    const vehicleId = qp(request, 'vehicleId');
    if (!vehicleId) return problem(400, 'vehicleId is required');
    return json(fuelTimeseries(vehicleId, from, to, qp(request, 'bucket') ?? 'day'));
  }),
  http.get('*/v1/fuel/quality', ({ request }) => json({ ...fuelQuality, ...range(request) })),

  // --- Analytics: eco-driving + KPI/reports --------------------------------
  http.get('*/v1/analytics/ecodriving/fleet', ({ request }) => {
    const { from, to } = range(request);
    return json({ from, to, fleet: ecoFleet(from, to) });
  }),
  http.get('*/v1/analytics/ecodriving/vehicles', ({ request }) => {
    const { from, to } = range(request);
    // The real route narrows to the vehicles asked for. Answering with the
    // whole fleet made a one-vehicle screen show the first row of it, which is
    // another vehicle's score under this vehicle's name.
    const wanted = new Set([...qpList(request, 'vehicleIds'), ...qpList(request, 'vehicleId')]);
    const rows = ecoVehicles(from, to);
    return json({
      from,
      to,
      vehicles: wanted.size > 0 ? rows.filter((row) => wanted.has(row.vehicleId)) : rows,
    });
  }),
  http.get('*/v1/analytics/ecodriving/drivers', ({ request }) => {
    const { from, to } = range(request);
    return json({ from, to, drivers: ecoDrivers(from, to) });
  }),
  http.get('*/v1/analytics/ecodriving/trips', ({ request }) => {
    const { from, to } = range(request);
    return json({ from, to, trips: ecoTrips(from, to) });
  }),
  // --- Analytics: driving score --------------------------------------------
  // Same envelopes as the real routes; the cursor codec lives in `driving.ts`
  // next to the fixtures so the preview pages exactly what the tests page.
  ...drivingHandlers,
  http.post('*/v1/reports/generate', async ({ request }) => {
    const body = await request.json().catch(() => ({}));
    return json(
      generateReportResponse((body ?? {}) as Parameters<typeof generateReportResponse>[0])
    );
  }),

  // --- Notifications -------------------------------------------------------
  http.get('*/v1/notifications/unread-count', () => json({ count: unreadCount })),
  http.get('*/v1/notifications', ({ request }) =>
    json(keysetPage(notifications, keyset(request).cursor, keyset(request).limit))
  ),

  // --- Admin & settings ----------------------------------------------------
  http.get('*/v1/admin/users', ({ request }) =>
    json(paginate(adminUsers, pg(request).page, pg(request).limit))
  ),
  http.get('*/v1/admin/grants/users', () => json({ users: grantUsers })),
  // A user's own grants. Without this the Access page listed people and then
  // showed nothing for whoever was selected.
  http.get('*/v1/admin/grants/:userId', ({ params }) => {
    const userId = String(params.userId);
    return json(grantsByUser[userId] ?? { userId, vehicleGrants: [], groupGrants: [] });
  }),
  http.get('*/v1/admin/branding', () => json(branding)),
  // The generic DELETE answers 204; this one answers JSON on the real API.
  http.delete('*/v1/admin/branding/logo', () => json({ message: 'Logo deleted successfully' })),
  http.get('*/v1/admin/settings/status', () => json(statusSettings)),
  http.get('*/v1/admin/settings/fuel', () => json(fuelSettings)),

  ...fuelModuleHandlers,
  ...profileInheritanceHandlers,
  ...analysisProfileHandlers,
  // The whole list, unpaginated, as the backend sends it.
  // The demo records no audit trail: an empty keyset page, the shape the backend answers.
  http.get('*/v1/admin/audit', () => json(keysetPage([], null))),
  http.get('*/v1/admin/audit/actions', () => json({ actions: auditActions })),
  http.get('*/v1/admin/fleet-health', () => json(fleetHealth())),
  http.get('*/v1/admin/retention', () => json(retentionInfo)),
  http.get('*/v1/admin/settings/modules', () => json(moduleSettings)),
  ...reportTemplateHandlers,
  http.get('*/v1/tracker-presets', () => json({ presets: trackerPresets })),

  // Outbound webhooks. Without these the Integrations page is the one screen in
  // the demo that shows nothing, which reads as a feature that does not exist
  // rather than one nobody has configured yet.
  http.get('*/v1/admin/webhooks', () => json({ data: webhookSubscriptions })),
  http.get('*/v1/admin/webhooks/:id/deliveries', ({ request, params }) => {
    const { cursor, limit } = keyset(request);
    const rows = params.id === webhookSubscriptions[0].id ? dispatchDeliveries : [];
    return json(keysetPage(rows, cursor, limit));
  }),
];
