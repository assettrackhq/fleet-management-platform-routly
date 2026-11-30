import { http } from 'msw';
import {
  decodeDrivingCursor,
  drivingDaily,
  drivingMap,
  drivingSummary,
  drivingViolations,
  encodeDrivingCursor,
  tripDrivingScore,
} from '../driving';
import { json, problem, qp, qpList, range } from './support';

export const drivingHandlers = (() => {
  const drivingScope = (request: Request) => ({
    vehicleIds: [...qpList(request, 'vehicleIds'), ...qpList(request, 'vehicleId')],
    driverIds: qpList(request, 'driverIds'),
    criteria: qpList(request, 'criteria'),
  });
  const drivingFilters = (request: Request) => {
    const { from, to } = range(request);
    const scope = drivingScope(request);
    return {
      from,
      to,
      ...(scope.vehicleIds.length > 0 ? { vehicleIds: scope.vehicleIds } : {}),
      ...(scope.driverIds.length > 0 ? { driverIds: scope.driverIds } : {}),
      criteria: scope.criteria,
      metric: 'distance' as const,
    };
  };
  const readCursor = (cursor: string | null) => {
    if (!cursor) return null;
    return decodeDrivingCursor(cursor);
  };
  return [
    http.get('*/v1/analytics/driving/summary', ({ request }) => {
      const { from, to } = range(request);
      const by = qp(request, 'by') ?? 'driver';
      const scope = drivingScope(request);
      const summary = drivingSummary(
        by === 'fleet' ? 'fleet' : by === 'vehicle' ? 'vehicle' : 'driver',
        from,
        to,
        scope
      );
      return json({ ...summary, filters: drivingFilters(request) });
    }),
    http.get('*/v1/analytics/driving/daily', ({ request }) => {
      const { from, to } = range(request);
      return json({
        days: drivingDaily(from, to, drivingScope(request)),
        filters: drivingFilters(request),
      });
    }),
    http.get('*/v1/analytics/driving/violations', ({ request }) => {
      const { from, to } = range(request);
      const url = new URL(request.url);
      const severities = new Set(qpList(request, 'severity').map((s) => s.toUpperCase()));
      const minValue = Number(url.searchParams.get('minValue'));
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 50), 1), 500);
      const cursor = readCursor(url.searchParams.get('cursor'));
      const rows = drivingViolations(from, to, drivingScope(request)).filter(
        (v) =>
          (severities.size === 0 || severities.has(v.severity)) &&
          (!Number.isFinite(minValue) || v.value >= minValue) &&
          (!cursor ||
            v.dateTime < cursor.begin ||
            (v.dateTime === cursor.begin && v.id < cursor.id))
      );
      const page = rows.slice(0, limit);
      const last = page[page.length - 1];
      const filters = drivingFilters(request);
      return json({
        rows: page,
        page: {
          limit,
          nextCursor:
            rows.length > limit && last ? encodeDrivingCursor(`${last.dateTime}|${last.id}`) : null,
        },
        filters: Number.isFinite(minValue) ? { ...filters, minValue } : filters,
      });
    }),
    // One trip's score. Never matched by `*/v1/trips/:id` (one segment), so
    // without this the generic fallback answered and the block read "NaN".
    http.get('*/v1/trips/:id/driving-score', ({ params }) => {
      const score = tripDrivingScore(String(params.id));
      return score ? json(score) : problem(404, 'Trip not found');
    }),
    http.get('*/v1/analytics/driving/violations/map', ({ request }) => {
      const { from, to } = range(request);
      const scope = drivingScope(request);
      return json({ ...drivingMap(from, to, scope), filters: drivingFilters(request) });
    }),
  ];
})();
