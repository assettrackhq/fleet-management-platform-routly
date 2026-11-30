import { HttpResponse, http } from 'msw';
import { vehicles } from '../../data';
import { fixtureUuid } from '../../fixtureUuid';
import { json } from '../support';
import { plans, records } from './data';
import { readingOf } from './fleet';
import { present, RANK } from './standing';
import type { DemoPlan } from './types';

type PlanBody = Partial<DemoPlan> & { vehicleId: string; name: string };

/**
 * A new plan for one vehicle. The backend's snapshot: a new plan starts from
 * the vehicle's reading, not from zero, or every plan made in the demo is born
 * overdue.
 */
export function planFor(vehicleId: string, body: Omit<PlanBody, 'vehicleId'>): DemoPlan {
  const current = readingOf(vehicleId);
  const odometerKm = current.odometerKm ?? 0;
  const engineHours = current.engineHours ?? 0;
  return {
    id: fixtureUuid(`mp_${Date.now()}_${vehicleId}`),
    vehicleId,
    name: body.name,
    notes: body.notes ?? null,
    intervalKm: body.intervalKm ?? null,
    intervalHours: body.intervalHours ?? null,
    intervalDays: body.intervalDays ?? null,
    leadKm: body.leadKm ?? null,
    leadHours: body.leadHours ?? null,
    leadDays: body.leadDays ?? null,
    lastServiceAt: body.lastServiceAt ?? null,
    odometerKm,
    engineHours,
    lastServiceKm: body.lastServiceKm ?? odometerKm,
    lastServiceHours: body.lastServiceHours ?? engineHours,
    isEnabled: body.isEnabled ?? true,
    createdAt: new Date().toISOString(),
  };
}

/** The plan list and its writes. Completion lives with the records it adds. */
export const planHandlers = [
  http.get('*/v1/maintenance/plans', ({ request }) => {
    const url = new URL(request.url);
    const wanted = url.searchParams.getAll('status[]').concat(url.searchParams.getAll('status'));
    const vehicleId = url.searchParams.get('vehicleId');
    const includeDisabled = url.searchParams.get('includeDisabled') === 'true';
    const rows = plans
      .filter((plan) => !vehicleId || plan.vehicleId === vehicleId)
      .filter((plan) => includeDisabled || plan.isEnabled)
      .map(present)
      .filter((row) => wanted.length === 0 || wanted.includes(row.status));
    return json({ data: rows.sort((a, b) => RANK[b.status] - RANK[a.status]) });
  }),

  http.post('*/v1/maintenance/plans', async ({ request }) => {
    const body = (await request.json()) as PlanBody;
    const created = planFor(body.vehicleId, body);
    plans.unshift(created);
    return json(present(created), { status: 201 });
  }),

  // Registered before `/plans/:id` would ever match a POST, and per vehicle
  // like the backend: a trailer fails the engine-hours axis, the rest land.
  http.post('*/v1/maintenance/plans/bulk', async ({ request }) => {
    const body = (await request.json()) as Omit<PlanBody, 'vehicleId'> & {
      vehicleIds?: string[];
      groupId?: string;
    };
    const created: ReturnType<typeof present>[] = [];
    const failed: Array<{ vehicleId: string; reason: string }> = [];
    // A group expands to its vehicles, the way the backend reads it.
    const grouped = body.groupId
      ? vehicles.filter((row) => row.groupId === body.groupId).map((row) => row.id)
      : [];
    for (const vehicleId of new Set([...(body.vehicleIds ?? []), ...grouped])) {
      const vehicle = vehicles.find((row) => row.id === vehicleId);
      if (!vehicle) {
        failed.push({ vehicleId, reason: 'Vehicle not found in this organisation' });
        continue;
      }
      if (body.intervalHours && vehicle.assetClass === 'UNPOWERED') {
        failed.push({ vehicleId, reason: 'Trailers have no engine-hours axis' });
        continue;
      }
      const plan = planFor(vehicleId, body);
      plans.unshift(plan);
      created.push(present(plan));
    }
    return json({ created, failed }, { status: 201 });
  }),

  http.patch('*/v1/maintenance/plans/:id', async ({ params, request }) => {
    const plan = plans.find((row) => row.id === params.id);
    if (!plan) return new HttpResponse(null, { status: 404 });
    const body = (await request.json()) as Partial<DemoPlan>;
    // The origin locks once rows exist, the way the backend refuses with 409.
    const touchesOrigin =
      body.lastServiceAt !== undefined ||
      body.lastServiceKm !== undefined ||
      body.lastServiceHours !== undefined;
    if (touchesOrigin && records.some((row) => row.planId === plan.id)) {
      return json(
        { title: 'Conflict', detail: 'This plan has service records', status: 409 },
        { status: 409 }
      );
    }
    const keep = <K extends keyof DemoPlan>(key: K) =>
      body[key] === undefined ? plan[key] : body[key];
    Object.assign(plan, {
      name: body.name ?? plan.name,
      notes: keep('notes'),
      intervalKm: keep('intervalKm'),
      intervalHours: keep('intervalHours'),
      intervalDays: keep('intervalDays'),
      leadKm: keep('leadKm'),
      leadHours: keep('leadHours'),
      leadDays: keep('leadDays'),
      lastServiceAt: keep('lastServiceAt'),
      lastServiceKm: keep('lastServiceKm'),
      lastServiceHours: keep('lastServiceHours'),
      isEnabled: body.isEnabled ?? plan.isEnabled,
    });
    // A hand-typed origin on a plan without records is the one to fall back to.
    if (touchesOrigin) plan.origin = undefined;
    return json(present(plan));
  }),

  http.delete('*/v1/maintenance/plans/:id', ({ params }) => {
    const index = plans.findIndex((row) => row.id === params.id);
    if (index === -1) return new HttpResponse(null, { status: 404 });
    plans.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),
];
