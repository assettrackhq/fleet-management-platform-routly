/**
 * Events journal: the active, type, source, window and paging filters.
 */

import { describe, expect, it } from 'vitest';
import { idsOf, journal, journalFixture, list } from './eventsJournal.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Events journal', () => {
  journalFixture('test-journal-filters');

  it('answers active now with open intervals and unresolved alerts', async () => {
    const body = await list('active=true');
    expect(new Set(idsOf(body.data))).toEqual(new Set([journal.ids.idle, journal.ids.alertOpen]));
    expect(body.data.every((row) => row.active)).toBe(true);

    const over = await list('active=false');
    expect(idsOf(over.data)).not.toContain(journal.ids.idle);
    expect(idsOf(over.data)).toContain(journal.ids.alertDone);
  });

  it('filters by type, source, geofence and window', async () => {
    expect(idsOf((await list('types=trip')).data)).toEqual([journal.ids.trip]);
    expect(idsOf((await list('withTrips=true')).data)).toContain(journal.ids.trip);
    expect(new Set(idsOf((await list('sources=alert')).data))).toEqual(
      new Set([journal.ids.alertOpen, journal.ids.alertDone])
    );
    // Without alerts listed, the event that raised one stands for itself.
    expect(idsOf((await list('sources=event')).data)).toEqual([
      journal.ids.raised,
      journal.ids.brake,
    ]);
    expect(idsOf((await list(`geofenceId=${journal.depotId}`)).data)).toEqual([journal.ids.visit]);
    // Overlap: the parking ended at 08:00, inside a window from 07:30.
    const window = await list('from=2026-09-01T07:30:00Z&to=2026-09-01T08:30:00Z');
    expect(new Set(idsOf(window.data))).toEqual(new Set([journal.ids.parking]));
  });

  it('pages by keyset, newest first, with no total', async () => {
    const first = await list('limit=4');
    expect(first.data).toHaveLength(4);
    expect(first.nextCursor).not.toBeNull();
    expect(first).not.toHaveProperty('pagination');
    const second = await list(`limit=4&cursor=${first.nextCursor}`);
    expect(second.nextCursor).toBeNull();
    expect([...idsOf(first.data), ...idsOf(second.data)]).toEqual(idsOf((await list()).data));
  });
});
