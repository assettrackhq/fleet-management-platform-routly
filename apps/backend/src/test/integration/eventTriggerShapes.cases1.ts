/**
 * Event types created through the API fire on ingest (#272), for every trigger
 * type the evaluator runs. Each one is saved with the body Event setup sends
 * (`eventTypePayload` in apps/frontend), telemetry goes in through the real
 * Flespi webhook, and the events stored must be exactly the ones the condition
 * calls for: raised where it holds, nothing where it does not.
 *
 * The API must store what the evaluator reads: with `{ field, operator: 'gt' }`
 * against `{ parameter, operator: '>' }`, a threshold or range saved in Event
 * setup would look configured and never fire.
 *
 * Gated on RUN_INTEGRATION_TESTS.
 */

import { expect, it } from 'vitest';
import { admin, app, prisma, setupPayload } from './eventTriggerShapes.fixture.js';
import { TRIGGER_CASES, type TriggerCase } from './support/triggerCases.js';
export function cases1() {
  it('refuses a config that does not fit its own trigger type', async () => {
    // A range's settings under a threshold: no operator, no value to compare.
    const range = TRIGGER_CASES.find((c) => c.triggerType === 'RANGE') as TriggerCase;
    const body = {
      ...setupPayload(range),
      slug: 'itest-272-mismatch',
      triggerType: 'THRESHOLD',
    };
    const res = await app.inject({
      method: 'POST',
      url: '/v1/admin/event-types',
      headers: admin(),
      payload: body,
    });
    expect(res.statusCode).toBe(400);
    expect(await prisma.eventTypeConfig.findUnique({ where: { slug: body.slug } })).toBeNull();
  });
}
