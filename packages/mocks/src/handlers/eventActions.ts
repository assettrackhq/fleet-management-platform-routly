import { HttpResponse, http } from 'msw';
import { id, iso } from '../data';
import { demoEventActions } from '../live';
import { eventTypes } from '../operations';
import { recordChange } from './changes';
import { json, problem } from './support';

/**
 * What each event type does when it happens, as the demo's ADMIN reads it.
 *
 * The four actions the demo alerts came from are seeded; one a visitor makes
 * lasts the session. Changes land on the event type's timeline, as in the API.
 */

type Action = Record<string, unknown> & { id: string; eventTypeId: string; name: string };

const typeOf = (slug: string) => eventTypes.find((type) => type.slug === slug);

const actions: Action[] = demoEventActions.flatMap(({ slug, ...rest }) => {
  const type = typeOf(slug);
  return type
    ? [{ ...rest, eventTypeId: type.id, createdAt: iso(new Date()), updatedAt: iso(new Date()) }]
    : [];
});

export const eventActionHandlers = [
  http.get('*/v1/event-actions', ({ request }) => {
    const eventTypeId = new URL(request.url).searchParams.get('eventTypeId');
    return json({ data: actions.filter((row) => !eventTypeId || row.eventTypeId === eventTypeId) });
  }),

  http.post('*/v1/event-actions', async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown>;
    const type = eventTypes.find((row) => row.id === body.eventTypeId);
    if (!type) return problem(404, 'Event type not found');
    const now = iso(new Date());
    const row: Action = {
      trigger: 'START',
      messageTemplate: null,
      severity: null,
      vehicleIds: [],
      groupIds: [],
      geofenceIds: [],
      notifyInApp: true,
      notifyEmail: false,
      notifyWebhook: false,
      notifyPush: false,
      dedupeWindowSec: 300,
      isEnabled: true,
      ...body,
      id: id('act'),
      eventTypeId: type.id,
      name: String(body.name ?? ''),
      createdAt: now,
      updatedAt: now,
    };
    actions.push(row);
    recordChange('event-type', type.id, {}, { action: row.name });
    return json(row, { status: 201 });
  }),

  http.patch('*/v1/event-actions/:id', async ({ params, request }) => {
    const row = actions.find((action) => action.id === params.id);
    if (!row) return problem(404, 'Event action not found');
    const body = (await request.json()) as Record<string, unknown>;
    const prefixed = (fields: Record<string, unknown>) =>
      Object.fromEntries(
        Object.entries(fields).map(([key, value]) => [`${row.name}: ${key}`, value])
      );
    recordChange('event-type', row.eventTypeId, prefixed(row), prefixed(body));
    Object.assign(row, body, { updatedAt: iso(new Date()) });
    return json(row);
  }),

  http.delete('*/v1/event-actions/:id', ({ params }) => {
    const index = actions.findIndex((action) => action.id === params.id);
    if (index === -1) return problem(404, 'Event action not found');
    const [row] = actions.splice(index, 1);
    recordChange('event-type', row.eventTypeId, { action: row.name }, { action: null });
    return new HttpResponse(null, { status: 204 });
  }),
];
