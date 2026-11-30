import { expect, it } from 'vitest';
import { saveEvents } from '../../../services/ingest/eventPersistence.js';
import { verifySignature } from '../../../services/webhooks/signing.js';
import {
  app,
  authHeaders,
  createSubscription,
  prisma,
  received,
  setNextStatus,
  testOrgId,
  vehicleId,
  waitFor,
} from './context.js';
export function deliveryCases() {
  it('dispatches a matching event end-to-end: delivery row + valid signature + DELIVERED', async () => {
    const created = await createSubscription({ eventTypeFilters: [] });
    expect(created.statusCode).toBe(201);
    const sub = JSON.parse(created.body);
    expect(sub.secret).toMatch(/^whsec_/); // full secret returned once on create
    expect(sub.secretMasked).toMatch(/^••••/);

    await saveEvents(app, [
      { vehicleId, type: 'HARSH_BRAKING', timestamp: new Date(), data: { distance: 42 } },
    ]);

    await waitFor(() => received.length >= 1);

    // The sink received exactly one signed request.
    expect(received).toHaveLength(1);
    const req = received[0];
    expect(req.headers['x-routly-event']).toBe('HARSH_BRAKING');
    expect(typeof req.headers['x-routly-delivery']).toBe('string');
    const sig = req.headers['x-routly-signature'] as string;
    expect(sig).toMatch(/^sha256=/);

    // Signature validates against the FULL secret (fetched directly from DB).
    const dbSub = await prisma.webhookSubscription.findFirstOrThrow({
      where: { organizationId: testOrgId },
    });
    expect(verifySignature(req.body, dbSub.secret, sig)).toBe(true);

    const payload = JSON.parse(req.body);
    expect(payload).toMatchObject({
      type: 'HARSH_BRAKING',
      vehicleId,
      organizationId: testOrgId,
      data: { distance: 42 },
    });
    expect(typeof payload.timestamp).toBe('string');

    // The delivery row landed as DELIVERED.
    await waitFor(async () => {
      const d = await prisma.webhookDelivery.findFirst({
        where: { subscription: { organizationId: testOrgId } },
      });
      return d?.status === 'DELIVERED';
    });
    const delivery = await prisma.webhookDelivery.findFirstOrThrow({
      where: { subscription: { organizationId: testOrgId } },
    });
    expect(delivery.status).toBe('DELIVERED');
    expect(delivery.statusCode).toBe(200);
    expect(delivery.attemptCount).toBe(1);
  });

  it('delivers a closed trip as TRIP_END, keyed on the trip activity rather than an event row', async () => {
    await createSubscription({ eventTypeFilters: ['TRIP_END'] });
    const end = new Date();
    const start = new Date(end.getTime() - 600_000);

    await saveEvents(app, [
      {
        vehicleId,
        type: 'TRIP_END',
        timestamp: end,
        lat: 59.3,
        lon: 18.1,
        data: { startTimestamp: start.toISOString(), distance: 12, duration: 600, maxSpeed: 80 },
      },
    ]);
    await waitFor(() => received.length >= 1);

    const trip = await prisma.activity.findFirstOrThrow({ where: { vehicleId, type: 'trip' } });
    expect(await prisma.event.count({ where: { vehicleId, type: 'TRIP_END' } })).toBe(0);
    expect(JSON.parse(received[0].body)).toMatchObject({
      id: trip.id,
      type: 'TRIP_END',
      vehicleId,
      data: { distance: 12, duration: 600, maxSpeed: 80 },
    });
    await waitFor(async () => {
      const d = await prisma.webhookDelivery.findFirst({ where: { activityId: trip.id } });
      return d?.status === 'DELIVERED';
    });
    const delivery = await prisma.webhookDelivery.findFirstOrThrow({
      where: { activityId: trip.id },
    });
    expect(delivery.eventId).toBeNull();
  });

  it('does NOT deliver when the event type is filtered out', async () => {
    await createSubscription({ eventTypeFilters: ['SPEEDING_START'] });

    await saveEvents(app, [{ vehicleId, type: 'HARSH_BRAKING', timestamp: new Date(), data: {} }]);
    // Give the (non-)dispatch a moment.
    await new Promise((r) => setTimeout(r, 300));

    expect(received).toHaveLength(0);
    const count = await prisma.webhookDelivery.count({
      where: { subscription: { organizationId: testOrgId } },
    });
    expect(count).toBe(0);
  });

  it('records FAILED + schedules a retry when the endpoint returns 500', async () => {
    setNextStatus(500);
    await createSubscription({ eventTypeFilters: [] });

    await saveEvents(app, [{ vehicleId, type: 'HARSH_BRAKING', timestamp: new Date(), data: {} }]);

    await waitFor(async () => {
      const d = await prisma.webhookDelivery.findFirst({
        where: { subscription: { organizationId: testOrgId } },
      });
      return d?.status === 'FAILED';
    });
    const delivery = await prisma.webhookDelivery.findFirstOrThrow({
      where: { subscription: { organizationId: testOrgId } },
    });
    expect(delivery.status).toBe('FAILED');
    expect(delivery.statusCode).toBe(500);
    expect(delivery.nextRetryAt).toBeTruthy();
  });

  it('POST /test pings the endpoint and reports the outcome', async () => {
    const created = await createSubscription({ eventTypeFilters: [] });
    const sub = JSON.parse(created.body);

    const res = await app.inject({
      method: 'POST',
      url: `/v1/admin/webhooks/${sub.id}/test`,
      headers: authHeaders(),
    });
    expect(res.statusCode).toBe(200);
    const result = JSON.parse(res.body);
    expect(result.status).toBe('DELIVERED');

    await waitFor(() => received.some((r) => r.headers['x-routly-event'] === 'WEBHOOK_TEST'));
    expect(received.some((r) => r.headers['x-routly-event'] === 'WEBHOOK_TEST')).toBe(true);
  });
}
