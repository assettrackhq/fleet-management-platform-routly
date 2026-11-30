import { HttpResponse, http } from 'msw';
import { groups, vehicles } from '../../data';
import { fixtureUuid } from '../../fixtureUuid';
import { json } from '../support';
import { ago, plans } from './data';
import { planFor } from './plans';
import { present } from './standing';
import type { DemoPlan, DemoTemplate } from './types';

/**
 * Reusable plan shapes, in the demo.
 *
 * Two seeds: one bound to the first group, one floating. Applying stamps
 * `sourceTemplateId` on the plans; editing with `propagate` moves only the
 * plans whose shared fields still match, the way the backend keeps a
 * hand-tuned plan out of the blast radius.
 */

const templates: DemoTemplate[] = [
  {
    id: fixtureUuid('mt_oil'),
    groupId: groups[0].id,
    name: 'Oil and filter change',
    notes: null,
    intervalKm: 15_000,
    intervalHours: null,
    intervalDays: 365,
    leadKm: 1_500,
    leadHours: null,
    leadDays: 30,
    isEnabled: true,
    createdAt: ago(400),
    updatedAt: ago(10),
  },
  {
    id: fixtureUuid('mt_brakes'),
    groupId: null,
    name: 'Brake inspection',
    notes: 'Pads, discs and fluid level',
    intervalKm: 30_000,
    intervalHours: 500,
    intervalDays: null,
    leadKm: null,
    leadHours: null,
    leadDays: null,
    isEnabled: true,
    createdAt: ago(300),
    updatedAt: ago(20),
  },
];

const TEMPLATE_SHARED = [
  'name',
  'notes',
  'intervalKm',
  'intervalHours',
  'intervalDays',
  'leadKm',
  'leadHours',
  'leadDays',
  'isEnabled',
] as const;

function presentTemplate(template: DemoTemplate) {
  const group = template.groupId ? groups.find((row) => row.id === template.groupId) : undefined;
  return {
    ...template,
    group: group ? { id: group.id, name: group.name } : null,
  };
}

export const templateHandlers = [
  http.get('*/v1/maintenance/templates', () => json({ data: templates.map(presentTemplate) })),

  http.post('*/v1/maintenance/templates', async ({ request }) => {
    const body = (await request.json()) as Partial<DemoTemplate> & { name: string };
    const created: DemoTemplate = {
      id: fixtureUuid(`mt_${Date.now()}`),
      groupId: body.groupId ?? null,
      name: body.name,
      notes: body.notes ?? null,
      intervalKm: body.intervalKm ?? null,
      intervalHours: body.intervalHours ?? null,
      intervalDays: body.intervalDays ?? null,
      leadKm: body.leadKm ?? null,
      leadHours: body.leadHours ?? null,
      leadDays: body.leadDays ?? null,
      isEnabled: body.isEnabled ?? true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    templates.push(created);
    return json(presentTemplate(created), { status: 201 });
  }),

  http.patch('*/v1/maintenance/templates/:id', async ({ params, request }) => {
    const template = templates.find((row) => row.id === params.id);
    if (!template) return new HttpResponse(null, { status: 404 });
    const body = (await request.json()) as Partial<DemoTemplate> & { propagate?: boolean };
    const before: Record<string, unknown> = { ...template };
    const mutable = template as unknown as Record<string, unknown>;
    const incoming = body as unknown as Record<string, unknown>;
    for (const field of TEMPLATE_SHARED) {
      if (field in incoming) mutable[field] = incoming[field] ?? null;
    }
    if (body.groupId !== undefined) template.groupId = body.groupId;
    template.updatedAt = new Date().toISOString();
    if (body.propagate) {
      for (const plan of plans) {
        if (plan.sourceTemplateId !== template.id) continue;
        const target = plan as unknown as Record<string, unknown>;
        for (const field of TEMPLATE_SHARED) {
          // An unset lead reads undefined on a plan, null on a template —
          // the same "no value", compared as such.
          if ((target[field] ?? null) === (before[field] ?? null)) {
            target[field] = mutable[field];
          }
        }
      }
    }
    return json(presentTemplate(template));
  }),

  http.delete('*/v1/maintenance/templates/:id', ({ params }) => {
    const index = templates.findIndex((row) => row.id === params.id);
    if (index === -1) return new HttpResponse(null, { status: 404 });
    templates.splice(index, 1);
    // Deleting detaches rather than orphans: the plans stay, template-free.
    for (const plan of plans) {
      if (plan.sourceTemplateId === params.id) plan.sourceTemplateId = null;
    }
    return new HttpResponse(null, { status: 204 });
  }),

  http.post('*/v1/maintenance/templates/:id/apply', async ({ params, request }) => {
    const template = templates.find((row) => row.id === params.id);
    if (!template) return new HttpResponse(null, { status: 404 });
    const body = (await request.json().catch(() => ({}))) as {
      vehicleIds?: string[];
      groupId?: string;
    };
    const groupId = body.groupId ?? template.groupId ?? undefined;
    const grouped = groupId
      ? vehicles.filter((row) => row.groupId === groupId).map((row) => row.id)
      : [];
    const created: ReturnType<typeof present>[] = [];
    const failed: Array<{ vehicleId: string; reason: string }> = [];
    const skipped: Array<{ vehicleId: string; reason: string }> = [];
    for (const vehicleId of new Set([...(body.vehicleIds ?? []), ...grouped])) {
      const vehicle = vehicles.find((row) => row.id === vehicleId);
      if (!vehicle) {
        failed.push({ vehicleId, reason: 'Vehicle not found in this organisation' });
        continue;
      }
      if (template.intervalHours && vehicle.assetClass === 'UNPOWERED') {
        failed.push({ vehicleId, reason: 'Trailers have no engine-hours axis' });
        continue;
      }
      // As the API: a vehicle already on this template keeps the plan it has.
      if (
        plans.some((row) => row.vehicleId === vehicleId && row.sourceTemplateId === template.id)
      ) {
        skipped.push({ vehicleId, reason: 'Already has a plan from this template' });
        continue;
      }
      const plan: DemoPlan = {
        ...planFor(vehicleId, {
          name: template.name,
          notes: template.notes,
          intervalKm: template.intervalKm,
          intervalHours: template.intervalHours,
          intervalDays: template.intervalDays,
          leadKm: template.leadKm,
          leadHours: template.leadHours,
          leadDays: template.leadDays,
          isEnabled: template.isEnabled,
        }),
        sourceTemplateId: template.id,
      };
      plans.unshift(plan);
      created.push(present(plan));
    }
    return json({ created, failed, skipped }, { status: 201 });
  }),
];
