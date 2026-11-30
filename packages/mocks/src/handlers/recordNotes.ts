import { HttpResponse, http } from 'msw';
import { DEMO_USER } from '../data';
import { fixtureUuid } from '../fixtureUuid';
import { json } from './support';

export interface MockNote {
  id: string;
  targetType: string;
  targetId: string;
  authorId: string;
  authorName: string;
  body: string;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

let notes: MockNote[] = [];
let counter = 0;

/** Tests each start from an empty board. */
export function resetRecordNotes(): void {
  notes = [];
  counter = 0;
}

/** Non-deleted notes on one record, for counts beside list rows. */
export function countNotes(targetType: string, targetId: string): number {
  return notes.filter(
    (row) => row.targetType === targetType && row.targetId === targetId && !row.deletedAt
  ).length;
}

const iso = () => new Date().toISOString();

export function live(targetType: string, targetId: string): MockNote[] {
  return notes
    .filter((row) => row.targetType === targetType && row.targetId === targetId && !row.deletedAt)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
}

function readBody(request: Request): Promise<{ body?: unknown }> {
  return request.json().catch(() => ({})) as Promise<{ body?: unknown }>;
}

export const noteHandlers = [
  http.get('*/v1/records/:type/:id/notes', ({ params }) =>
    json({ data: live(String(params.type), String(params.id)) })
  ),

  http.post('*/v1/records/:type/:id/notes', async ({ params, request }) => {
    const { body } = await readBody(request);
    if (typeof body !== 'string' || body.trim() === '' || body.length > 5000) {
      return new HttpResponse(null, { status: 400 });
    }
    counter += 1;
    const stamp = iso();
    const note: MockNote = {
      id: fixtureUuid(`note_demo_${counter}`),
      targetType: String(params.type),
      targetId: String(params.id),
      authorId: DEMO_USER.id,
      authorName: DEMO_USER.name,
      body,
      createdAt: stamp,
      updatedAt: stamp,
      deletedAt: null,
    };
    notes.push(note);
    return json(note, { status: 201 });
  }),

  http.patch('*/v1/records/:type/:id/notes/:noteId', async ({ params, request }) => {
    const note = notes.find(
      (row) =>
        row.id === params.noteId &&
        row.targetType === params.type &&
        row.targetId === params.id &&
        !row.deletedAt
    );
    if (!note) return new HttpResponse(null, { status: 404 });
    const { body } = await readBody(request);
    if (typeof body !== 'string' || body.trim() === '' || body.length > 5000) {
      return new HttpResponse(null, { status: 400 });
    }
    note.body = body;
    note.updatedAt = iso();
    return json(note);
  }),

  http.delete('*/v1/records/:type/:id/notes/:noteId', ({ params }) => {
    const note = notes.find(
      (row) =>
        row.id === params.noteId &&
        row.targetType === params.type &&
        row.targetId === params.id &&
        !row.deletedAt
    );
    if (!note) return new HttpResponse(null, { status: 404 });
    note.deletedAt = iso();
    return new HttpResponse(null, { status: 204 });
  }),
];
