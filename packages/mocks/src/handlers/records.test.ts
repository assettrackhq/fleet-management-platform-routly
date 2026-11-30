import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { server } from '../node.js';
import { logbook } from '../timeline';
import { resetRecordNotes } from './records';

/**
 * Notes and timelines over the demo fleet, through HTTP.
 *
 * The store is in memory and shared per process; each test starts from an
 * empty board so one test's notes never leak into the next.
 */
async function call(
  method: string,
  path: string,
  body?: unknown
): Promise<{ status: number; json: unknown }> {
  const response = await fetch(`http://demo.test/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, json: text ? (JSON.parse(text) as unknown) : null };
}

beforeAll(() => server.listen());
afterAll(() => server.close());
beforeEach(() => resetRecordNotes());

const trip = logbook[0];

describe('demo record notes', () => {
  it('pins a note and lists it oldest first', async () => {
    const first = await call('POST', `/v1/records/trip/${trip.id}/notes`, { body: 'one' });
    expect(first.status).toBe(201);
    await call('POST', `/v1/records/trip/${trip.id}/notes`, { body: 'two' });

    const listed = await call('GET', `/v1/records/trip/${trip.id}/notes`);
    expect(listed.status).toBe(200);
    expect((listed.json as { data: { body: string }[] }).data.map((n) => n.body)).toEqual([
      'one',
      'two',
    ]);
  });

  it('rejects empty and oversized bodies', async () => {
    expect((await call('POST', `/v1/records/trip/${trip.id}/notes`, { body: '  ' })).status).toBe(
      400
    );
    expect(
      (await call('POST', `/v1/records/trip/${trip.id}/notes`, { body: 'x'.repeat(5001) })).status
    ).toBe(400);
  });

  it('edits and soft-deletes', async () => {
    const created = await call('POST', `/v1/records/trip/${trip.id}/notes`, { body: 'draft' });
    const id = (created.json as { id: string }).id;

    const updated = await call('PATCH', `/v1/records/trip/${trip.id}/notes/${id}`, {
      body: 'final',
    });
    expect(updated.status).toBe(200);
    expect((updated.json as { body: string }).body).toBe('final');

    const removed = await call('DELETE', `/v1/records/trip/${trip.id}/notes/${id}`);
    expect(removed.status).toBe(204);

    const listed = await call('GET', `/v1/records/trip/${trip.id}/notes`);
    expect((listed.json as { data: unknown[] }).data).toEqual([]);

    const missing = await call('PATCH', `/v1/records/trip/${trip.id}/notes/${id}`, {
      body: 'again',
    });
    expect(missing.status).toBe(404);
  });

  it('merges lifecycle, moments and notes in the timeline', async () => {
    await call('POST', `/v1/records/trip/${trip.id}/notes`, { body: 'timeline note' });

    const timeline = await call('GET', `/v1/records/trip/${trip.id}/timeline`);
    expect(timeline.status).toBe(200);
    const kinds = ((timeline.json as { data: { kind: string }[] }).data ?? []).map((i) => i.kind);
    expect(kinds).toContain('lifecycle');
    expect(kinds).toContain('moment');
    expect(kinds).toContain('note');

    const notesOnly = await call('GET', `/v1/records/trip/${trip.id}/timeline?kind=note`);
    const noteKinds = ((notesOnly.json as { data: { kind: string }[] }).data ?? []).map(
      (i) => i.kind
    );
    expect(noteKinds).toEqual(['note']);
  });
});
