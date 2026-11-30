import { eventTypeOfSlug } from '@routly/shared';

import { expect, it } from 'vitest';
import {
  app,
  orgId,
  POINT_SLUG,
  prisma,
  type Row,
  rows,
  STATE_SLUG,
  TWIN_SLUG,
  vehicleId,
} from './statefulEventJournal.fixture.js';
export function cases1() {
  it('writes the event under the slug’s code and the interval under the slug, both with the severity', async () => {
    const events = await prisma.event.findMany({
      where: { vehicleId },
      orderBy: { timestamp: 'asc' },
    });
    expect(events.map((event) => event.type)).toEqual([
      eventTypeOfSlug(STATE_SLUG),
      eventTypeOfSlug(POINT_SLUG),
    ]);
    expect(eventTypeOfSlug(STATE_SLUG)).toBe('ITEST_273_DOOR_OPEN');

    const activity = await prisma.activity.findFirstOrThrow({ where: { vehicleId } });
    expect(activity).toMatchObject({ type: STATE_SLUG, severity: 'HIGH' });
    expect(activity.end).not.toBeNull();
  });

  it('lists the stateful type once, as its interval, with its severity', () => {
    const stateful = rows.filter(
      (row) => row.type === STATE_SLUG || row.type === eventTypeOfSlug(STATE_SLUG)
    );
    expect(stateful).toHaveLength(1);
    expect(stateful[0]).toMatchObject({ source: 'activity', type: STATE_SLUG, severity: 'HIGH' });
  });

  it('lists the point type as its event, with its severity', () => {
    const point = rows.filter((row) => row.type === eventTypeOfSlug(POINT_SLUG));
    expect(point).toHaveLength(1);
    expect(point[0]).toMatchObject({ source: 'event', severity: 'CRITICAL' });
  });

  it('filters by that severity', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/v1/events/journal?vehicleId=${vehicleId}&severity=CRITICAL`,
      headers: { 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' },
    });
    const body = response.json() as { data: Row[] };
    expect(body.data.map((row) => row.type)).toEqual([eventTypeOfSlug(POINT_SLUG)]);
  });

  it('refuses a slug whose events would be written under another type’s', async () => {
    await prisma.eventTypeConfig.create({
      data: {
        name: 'Twin',
        slug: TWIN_SLUG,
        triggerType: 'THRESHOLD',
        triggerConfig: { field: 'twin', operator: 'gt', value: 0 },
      },
    });
    const response = await app.inject({
      method: 'POST',
      url: '/v1/admin/event-types',
      headers: { 'x-test-org-id': orgId, 'x-test-role': 'ADMIN' },
      payload: {
        name: 'Twin',
        slug: 'itest-273-twin',
        triggerType: 'THRESHOLD',
        triggerConfig: { field: 'twin', operator: 'gt', value: 0 },
      },
    });
    expect(response.statusCode, response.body).toBe(409);
  });
}
