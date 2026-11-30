/**
 * Events journal: which rows the union holds and who may see them.
 */

import { describe, expect, it } from 'vitest';
import { idsOf, journal, journalFixture, list } from './eventsJournal.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Events journal', () => {
  journalFixture('test-journal-sources');

  it('lists every source once, without trips, newest first', async () => {
    const body = await list();

    expect(idsOf(body.data)).toEqual([
      journal.ids.alertDone,
      journal.ids.alertOpen,
      journal.ids.idle,
      journal.ids.visit,
      journal.ids.brake,
      journal.ids.parking,
    ]);
    expect(body.data).toHaveLength(6);
    expect(body.nextCursor).toBeNull();
    const visit = body.data.find((row) => row.id === journal.ids.visit);
    expect(visit?.Geofence?.name).toBe('Depot');
    expect(body.data.find((row) => row.id === journal.ids.parking)?.notesCount).toBe(1);
    // A trip alert links to its trip; the others have nothing to link to.
    expect(body.data.find((row) => row.id === journal.ids.alertDone)?.activityId).toBe(
      journal.ids.tripOf
    );
    expect(body.data.find((row) => row.id === journal.ids.alertOpen)?.activityId).toBeNull();
  });

  it("never shows another organisation's rows", async () => {
    const ours = await list();
    expect(idsOf(ours.data)).not.toContain(journal.ids.foreign);

    const theirs = await list('', () => journal.otherOrgId);
    expect(idsOf(theirs.data)).toEqual([journal.ids.foreign]);
  });

  it('covers the group subtree and intersects with a vehicle', async () => {
    const byGroup = await list(`groupId=${journal.northId}`);
    expect(new Set(byGroup.data.map((row) => row.vehicleId))).toEqual(new Set([journal.truckId]));
    expect(byGroup.data).toHaveLength(4);

    const crossed = await list(`groupId=${journal.northId}&vehicleId=${journal.vanId}`);
    expect(crossed.data).toHaveLength(0);

    const both = await list(`vehicleIds=${journal.truckId},${journal.vanId}`);
    expect(both.data).toHaveLength(6);
    const one = await list(`vehicleIds=${journal.vanId}`);
    expect(new Set(one.data.map((row) => row.vehicleId))).toEqual(new Set([journal.vanId]));
  });
});
