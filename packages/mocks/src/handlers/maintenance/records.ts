import { HttpResponse, http } from 'msw';
import { keysetPage } from '../../data';
import { fixtureUuid } from '../../fixtureUuid';
import { json, keyset, problem, qp, range } from '../support';
import { plans, records } from './data';
import { readingOf } from './fleet';
import { costOf, type ItemBody, itemRows } from './items';
import { presentRecord, recomputeOrigin } from './journal';
import { orderRecords, RECORD_SORTS, withSortValue } from './recordOrder';
import type { DemoRecord } from './types';

type RecordBody = Omit<Partial<DemoRecord>, 'items' | 'cost'> & {
  cost?: number | string | null;
  items?: ItemBody[];
};

/** Completing a plan, and the history it leaves behind. */
export const recordHandlers = [
  http.post('*/v1/maintenance/plans/:id/complete', async ({ params, request }) => {
    const plan = plans.find((row) => row.id === params.id);
    if (!plan) return new HttpResponse(null, { status: 404 });
    const body = (await request.json()) as {
      performedAt?: string;
      odometerKm?: number | null;
      cost?: number | null;
      vendor?: string | null;
    };

    const odometerKm = body.odometerKm ?? plan.odometerKm;
    const record: DemoRecord = {
      id: fixtureUuid(`mr_${Date.now()}`),
      vehicleId: plan.vehicleId,
      planId: plan.id,
      name: plan.name,
      performedAt: body.performedAt ?? new Date().toISOString(),
      odometerKm,
      engineHours: null,
      cost: body.cost == null ? null : body.cost.toFixed(2),
      currency: 'EUR',
      vendor: body.vendor ?? null,
      location: null,
      items: [],
      attachments: [],
      createdById: null,
    };
    records.unshift(record);
    // Through the journal, so a back-dated completion does not pull the plan back.
    recomputeOrigin(plan.id);

    return json(presentRecord(record), { status: 201 });
  }),

  // The vehicle page asks for one vehicle's history; the API filters it, so
  // the demo does too.
  http.get('*/v1/maintenance/records', ({ request }) => {
    const vehicleId = qp(request, 'vehicleId');
    const planId = qp(request, 'planId');
    const vendor = qp(request, 'vendor')?.toLowerCase();
    const { from, to } = range(request);
    const sort = qp(request, 'sort') ?? 'performedAt';
    if (!(RECORD_SORTS as readonly string[]).includes(sort)) {
      return problem(400, `sort must be one of ${RECORD_SORTS.join(', ')}`);
    }
    const { cursor, limit } = keyset(request);
    const rows = orderRecords(
      withSortValue(records, sort).filter(
        (record) =>
          (!vehicleId || record.vehicleId === vehicleId) &&
          (!planId || record.planId === planId) &&
          (!vendor || (record.vendor ?? '').toLowerCase().includes(vendor)) &&
          (!from || record.performedAt >= from) &&
          (!to || record.performedAt <= to)
      ),
      sort,
      qp(request, 'dir') ?? 'desc'
    );
    const page = keysetPage(rows, cursor, Math.min(200, Math.max(1, limit)));
    return json({ ...page, data: page.data.map(presentRecord) });
  }),

  http.post('*/v1/maintenance/records', async ({ request }) => {
    const body = (await request.json()) as RecordBody & { vehicleId: string; name: string };
    const items = itemRows(body.items ?? []);
    // Readings default to the vehicle's own, as the backend's do: a service
    // logged without one still restarts the plan from where the truck stands.
    const current = readingOf(body.vehicleId);
    const record: DemoRecord = {
      id: fixtureUuid(`mr_${Date.now()}`),
      vehicleId: body.vehicleId,
      planId: body.planId ?? null,
      name: body.name,
      performedAt: body.performedAt ?? new Date().toISOString(),
      odometerKm: body.odometerKm ?? current.odometerKm,
      engineHours: body.engineHours ?? current.engineHours,
      cost: costOf(items, body.cost) ?? null,
      currency: body.currency ?? 'EUR',
      vendor: body.vendor ?? null,
      notes: body.notes ?? null,
      location: body.location ?? null,
      items,
      attachments: [],
      createdById: null,
    };
    records.unshift(record);
    // Logged against a plan, the record moves it, as it does in the backend.
    recomputeOrigin(record.planId);
    return json(presentRecord(record), { status: 201 });
  }),

  // One row, for the record page. `export` is the file route registered after
  // this one: answering nothing hands the request on to it.
  http.get('*/v1/maintenance/records/:id', ({ params }) => {
    if (params.id === 'export') return undefined;
    const record = records.find((row) => row.id === params.id);
    if (!record) return problem(404, 'Service record not found');
    return json(presentRecord(record));
  }),

  http.patch('*/v1/maintenance/records/:id', async ({ params, request }) => {
    const record = records.find((row) => row.id === params.id);
    if (!record) return new HttpResponse(null, { status: 404 });
    const body = (await request.json()) as RecordBody;
    if (record.items.length > 0 && !body.items && body.cost !== undefined) {
      return problem(400, 'This record is itemised: its cost is the sum of its positions');
    }
    const before = record.planId;
    const items = body.items ? itemRows(body.items) : undefined;
    const cost = costOf(items, body.cost);
    const keep = <K extends keyof RecordBody & keyof DemoRecord>(key: K) =>
      body[key] === undefined ? record[key] : (body[key] as DemoRecord[K]);
    Object.assign(record, {
      name: body.name ?? record.name,
      performedAt: body.performedAt ?? record.performedAt,
      odometerKm: keep('odometerKm'),
      engineHours: keep('engineHours'),
      cost: cost === undefined ? record.cost : cost,
      currency: body.currency ?? record.currency,
      planId: keep('planId'),
      vendor: keep('vendor'),
      notes: keep('notes'),
      status: body.status ?? record.status,
      location: keep('location'),
      items: items ?? record.items,
    });
    // Relinking moves two plans; editing in place moves one.
    recomputeOrigin(before);
    recomputeOrigin(record.planId);
    return json(presentRecord(record));
  }),

  http.delete('*/v1/maintenance/records/:id', ({ params }) => {
    const index = records.findIndex((row) => row.id === params.id);
    if (index === -1) return new HttpResponse(null, { status: 404 });
    const [removed] = records.splice(index, 1);
    recomputeOrigin(removed.planId);
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('*/v1/maintenance/records/bulk-delete', async ({ request }) => {
    const body = (await request.json()) as { ids?: string[] };
    const before = records.length;
    const touched = new Set<string | null>();
    for (const id of new Set(body.ids ?? [])) {
      const index = records.findIndex((row) => row.id === id);
      if (index === -1) continue;
      touched.add(records[index].planId);
      records.splice(index, 1);
    }
    for (const planId of touched) recomputeOrigin(planId);
    return json({ deleted: before - records.length });
  }),
];
