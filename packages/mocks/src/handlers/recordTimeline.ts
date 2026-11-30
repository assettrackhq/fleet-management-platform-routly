import { HttpResponse, http } from 'msw';
import { reportTemplates } from '../analytics';
import { drivers } from '../data';
import { fixtureUuid } from '../fixtureUuid';
import { eventTypes } from '../operations';
import { reportRunTimeline } from '../reportRuns';
import { logbook } from '../timeline';
import { changeItems } from './changes';
import { live } from './recordNotes';
import { json } from './support';

export const timelineHandlers = [
  http.get('*/v1/records/:type/:id/timeline', ({ params, request }) => {
    const url = new URL(request.url);
    const kind = url.searchParams.get('kind');
    const limit = Math.min(Math.max(Number(url.searchParams.get('limit') ?? 50), 1), 200);
    const targetType = String(params.type);
    const targetId = String(params.id);

    const items: Array<Record<string, unknown>> = [];
    const template =
      targetType === 'report-template'
        ? reportTemplates.find((row) => row.id === targetId)
        : undefined;
    if (targetType === 'report-template' && !template)
      return new HttpResponse(null, { status: 404 });
    if (template)
      items.push({
        id: fixtureUuid(`lifecycle:report-template:${template.id}`),
        kind: 'lifecycle',
        at: template.createdAt,
        actor: { type: 'SYSTEM', name: null },
        summary: 'Report template created',
      });
    if (targetType === 'event-type') {
      const eventType = eventTypes.find((row) => row.id === targetId);
      if (eventType)
        items.push({
          id: fixtureUuid(`lifecycle:event-type:${eventType.id}`),
          kind: 'lifecycle',
          at: eventType.createdAt,
          actor: { type: 'SYSTEM', name: null },
          summary: 'Event type created',
        });
    }
    const trip = targetType === 'trip' ? logbook.find((t) => t.id === targetId) : undefined;
    if (trip) {
      items.push({
        id: fixtureUuid(`lifecycle:trip:${trip.id}`),
        kind: 'lifecycle',
        at: trip.createdAt,
        actor: { type: 'SYSTEM', name: null },
        summary: 'Trip recorded',
      });
      items.push({
        id: fixtureUuid(`moment:trip-start:${trip.id}`),
        kind: 'moment',
        at: trip.startTime,
        actor: null,
        summary: 'Trip started',
        moment: 'trip-start',
      });
      items.push({
        id: fixtureUuid(`moment:trip-end:${trip.id}`),
        kind: 'moment',
        at: trip.endTime,
        actor: null,
        summary: 'Trip ended',
        moment: 'trip-end',
      });
    }
    // A driver's history starts where the API's does: the day they were added.
    const driver = targetType === 'driver' ? drivers.find((d) => d.id === targetId) : undefined;
    if (driver?.createdAt) {
      items.push({
        id: fixtureUuid(`lifecycle:driver:${driver.id}`),
        kind: 'lifecycle',
        at: driver.createdAt,
        actor: { type: 'SYSTEM', name: null },
        summary: 'Driver added',
      });
    }
    if (targetType === 'report-template') items.push(...reportRunTimeline(targetId));
    items.push(...changeItems(targetType, targetId));
    for (const note of live(targetType, targetId)) {
      items.push({
        id: fixtureUuid(`note:${note.id}`),
        kind: 'note',
        at: note.createdAt,
        actor: { type: 'USER', name: note.authorName },
        summary: note.body,
        noteId: note.id,
      });
    }

    const filtered = kind ? items.filter((item) => item.kind === kind) : items;
    filtered.sort((a, b) =>
      (a.at as string) < (b.at as string) ? 1 : (a.at as string) > (b.at as string) ? -1 : 0
    );
    return json({ data: filtered.slice(0, limit), nextCursor: null });
  }),
];
