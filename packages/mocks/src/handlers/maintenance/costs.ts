import { http } from 'msw';
import { logbook } from '../../timeline';
import { bound, json } from '../support';
import { records } from './data';
import { vehicleOf } from './fleet';

/** Spend per vehicle and currency, parts against labour, and per 1000 km driven. */
export const costHandlers = [
  http.get('*/v1/maintenance/costs', ({ request }) => {
    const url = new URL(request.url);
    const vehicleId = url.searchParams.get('vehicleId');
    // A bare day is the whole day, as on every other journal window.
    const from = bound(url.searchParams.get('from'), 'from') || new Date(0).toISOString();
    const to = bound(url.searchParams.get('to'), 'to') || new Date().toISOString();

    const inRange = records.filter((record) => {
      if (vehicleId && record.vehicleId !== vehicleId) return false;
      return record.performedAt >= from && record.performedAt <= to;
    });
    const distanceKm = new Map<string, number>();
    for (const trip of logbook) {
      if (vehicleId && trip.vehicleId !== vehicleId) continue;
      if (trip.startTime < from || trip.startTime > to) continue;
      distanceKm.set(trip.vehicleId, (distanceKm.get(trip.vehicleId) ?? 0) + trip.distance);
    }

    const round2 = (value: number) => Math.round(value * 100) / 100;
    const buckets = new Map<
      string,
      {
        vehicleId: string;
        name: string | null;
        currency: string;
        records: number;
        costTotal: number;
        costParts: number;
        costLabour: number;
      }
    >();
    for (const record of inRange) {
      const key = `${record.vehicleId}|${record.currency}`;
      const bucket = buckets.get(key) ?? {
        vehicleId: record.vehicleId,
        name: vehicleOf(record.vehicleId).name,
        currency: record.currency,
        records: 0,
        costTotal: 0,
        costParts: 0,
        costLabour: 0,
      };
      bucket.records += 1;
      bucket.costTotal += Number(record.cost ?? 0);
      for (const item of record.items) {
        const line = Number(item.quantity) * Number(item.unitPrice);
        if (!Number.isFinite(line)) continue;
        if (item.kind === 'LABOUR') bucket.costLabour += line;
        else bucket.costParts += line;
      }
      buckets.set(key, bucket);
    }

    const rows = [...buckets.values()].map((bucket) => {
      const driven = distanceKm.get(bucket.vehicleId) ?? 0;
      return {
        ...bucket,
        distanceKm: round2(driven),
        costTotal: round2(bucket.costTotal),
        costParts: round2(bucket.costParts),
        costLabour: round2(bucket.costLabour),
        per1000km: driven > 0 ? round2((1000 * bucket.costTotal) / driven) : null,
      };
    });
    rows.sort((a, b) => b.costTotal - a.costTotal);

    return json({
      rows,
      filters: { from, to, ...(vehicleId ? { vehicleIds: [vehicleId] } : {}) },
    });
  }),
];
