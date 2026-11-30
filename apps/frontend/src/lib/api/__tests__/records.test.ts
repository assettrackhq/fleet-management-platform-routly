import { logbook } from '@routly/mocks';
// The demo backend the client fetches from; see vitest.setup.ts.
import '@routly/mocks/node';
import { describe, expect, it, vi } from 'vitest';

// A browser resolves `/api/...` against the page; Node's Request refuses a
// relative URL. Same patch as transport.test.ts, which needs it for the same
// reason.
vi.hoisted(() => {
  const NodeRequest = globalThis.Request;
  globalThis.Request = class extends NodeRequest {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(
        typeof input === 'string' && input.startsWith('/')
          ? new URL(input, 'http://localhost')
          : input,
        init
      );
    }
  } as typeof Request;
});

import { createRecordNote, getRecordNotes, getRecordTimeline } from '../records';

/**
 * Notes and timelines against the same handlers the demo runs.
 *
 * The mock server is already listening (vitest.setup); the store is shared
 * per process, so every assertion scopes to a body no other test writes.
 */
const tripId = logbook[0].id;
const uniqueBody = () => `note ${Date.now()} ${Math.random().toString(36).slice(2)}`;

describe('record notes API', () => {
  it('pins a note and reads it back on the trip', async () => {
    const body = uniqueBody();
    const created = await createRecordNote('trip', tripId, body);

    expect(created.body).toBe(body);
    expect(created.authorId).toBeTruthy();

    const notes = await getRecordNotes('trip', tripId);
    expect(notes.map((note) => note.body)).toContain(body);
  });

  it('serves the note inside the timeline', async () => {
    const body = uniqueBody();
    await createRecordNote('trip', tripId, body);

    const timeline = await getRecordTimeline('trip', tripId, { kind: 'note' });
    expect(timeline.data.length).toBeGreaterThan(0);
    expect(timeline.data.every((item) => item.kind === 'note')).toBe(true);
    expect(timeline.data.map((item) => item.summary)).toContain(body);
  });
});
