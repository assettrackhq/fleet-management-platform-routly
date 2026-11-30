import { HttpResponse, http } from 'msw';
import { id, iso } from '../data';
import { fixtureUuid } from '../fixtureUuid';
import { eventTypes } from '../operations';
import { sensorTypesInUse } from '../sensorCapture';
import { recordChange } from './changes';
import { json, problem } from './support';

/**
 * Event setup, as the API answers the demo's org ADMIN.
 *
 * Every seeded type is a system type, which an org admin may change only the
 * display of: the API stores that as the organization's override and refuses
 * any other field with a 403. Without these handlers a PATCH fell through to
 * the generic `{ success: true }`, so the demo "saved" whatever was sent and
 * showed none of it.
 *
 * A type the visitor creates is the organization's own: every field of it,
 * the Output tab's `outputConfig` included, is kept and listed back. The
 * Output tab's sensor choice lists what the demo fleet's units carry.
 */

type Row = Record<string, unknown> & { id: string; isSystem: boolean };

/** This demo organization's display of each system type, by type id. */
const displayOverrides = new Map<string, Record<string, unknown>>();

/** Types created in this demo session; the API's custom (non-system) types. */
const custom: Row[] = [];

function withDisplay(row: (typeof eventTypes)[number]) {
  const override = displayOverrides.get(row.id);
  return {
    ...row,
    displayConfig: override ?? row.displayConfig ?? null,
    displayOverridden: override !== undefined,
  };
}

type Listed = Record<string, unknown>;
type Filter = (row: Listed) => boolean;

/**
 * `GET /v1/event-types`: domain, a case-insensitive search of
 * name and slug, and active types only unless `isActive=false` is asked for.
 */
function publicFilters(params: URLSearchParams): Filter[] {
  const domain = params.get('domain');
  const search = params.get('search')?.toLowerCase();
  const isActive = params.get('isActive') !== 'false';
  return [
    (row) => row.isActive === isActive,
    (row) => !domain || row.domain === domain,
    (row) =>
      !search ||
      [row.name, row.slug].some((field) =>
        String(field ?? '')
          .toLowerCase()
          .includes(search)
      ),
  ];
}

/**
 * `GET /v1/admin/event-types`: no search and no default on `isActive`, so
 * without it both enabled and disabled types are listed.
 */
function adminFilters(params: URLSearchParams): Filter[] {
  const domain = params.get('domain');
  const isActive = params.get('isActive');
  const triggerType = params.get('triggerType');
  return [
    (row) => isActive === null || row.isActive === (isActive !== 'false'),
    (row) => !domain || row.domain === domain,
    (row) => !triggerType || row.triggerType === triggerType,
  ];
}

const list =
  (filtersOf: (params: URLSearchParams) => Filter[]) =>
  ({ request }: { request: Request }) => {
    const filters = filtersOf(new URL(request.url).searchParams);
    const data = [...eventTypes.map(withDisplay), ...custom].filter((row: Listed) =>
      filters.every((keep) => keep(row))
    );
    return json({ data, count: data.length });
  };

export const eventTypeHandlers = [
  http.get('*/v1/event-types', list(publicFilters)),
  http.get('*/v1/admin/event-types', list(adminFilters)),
  http.get('*/v1/admin/sensor-types', () => json({ data: sensorTypesInUse() })),

  http.post('*/v1/admin/event-types', async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const now = iso(new Date());
    const row: Row = {
      description: null,
      domain: 'GENERAL',
      severity: 'LOW',
      isActive: true,
      displayConfig: null,
      ...body,
      id: id('ety'),
      organizationId: fixtureUuid('org_demo_fleet'),
      isSystem: false,
      displayOverridden: false,
      createdAt: now,
      updatedAt: now,
    };
    custom.push(row);
    recordChange('event-type', row.id, {}, { name: row.name });
    return json(row, { status: 201 });
  }),

  http.patch('*/v1/admin/event-types/:id', async ({ params, request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const own = custom.find((type) => type.id === params.id);
    if (own) {
      recordChange('event-type', own.id, own, body);
      Object.assign(own, body, { updatedAt: iso(new Date()) });
      return json(own);
    }

    const row = eventTypes.find((type) => type.id === params.id);
    if (!row) return problem(404, 'Event type not found');
    const refused = Object.keys(body).filter(
      (key) => key !== 'displayConfig' && body[key] !== undefined
    );
    if (row.isSystem && refused.length > 0) {
      return problem(
        403,
        `System event types are shared by every organization; only displayConfig can be changed, for this organization. Refused: ${refused.join(', ')}`
      );
    }
    recordChange('event-type', row.id, withDisplay(row), body);
    if (body.displayConfig === null) displayOverrides.delete(row.id);
    else if (body.displayConfig !== undefined) {
      displayOverrides.set(row.id, body.displayConfig as Record<string, unknown>);
    }
    return json(withDisplay(row));
  }),

  http.delete('*/v1/admin/event-types/:id', ({ params }) => {
    const index = custom.findIndex((type) => type.id === params.id);
    if (index === -1) return problem(403, 'System event types cannot be deleted');
    custom.splice(index, 1);
    return new HttpResponse(null, { status: 204 });
  }),

  http.delete('*/v1/admin/event-types/:id/display-override', ({ params }) => {
    const row = eventTypes.find((type) => type.id === params.id);
    if (!row) return problem(404, 'Event type not found');
    displayOverrides.delete(row.id);
    return json(withDisplay(row));
  }),
];
