/**
 * Response contracts for the routes no other suite reaches.
 *
 * Every route here declares a response schema, and under NODE_ENV=test the
 * response check throws on a mismatch, so a 500 in place of the expected
 * status is a schema the handler does not keep. They were left out of the
 * typed-responses sweep because each needs something outside the API: a
 * tracker gateway, a telemetry provider, a Flespi account. The gateways are
 * played by a loopback stub (`support/gatewayStub.ts`).
 *
 * Gated on RUN_INTEGRATION_TESTS, like the rest of the integration suite.
 */

import { describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import {
  app,
  gateway,
  headers,
  prisma,
  vehicleId,
  WEBHOOK_SECRET,
} from './responseContracts.fixture.js';
export function cases1() {
  describe('device commands', () => {
    it('lists the configured gateway', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/v1/commands/capabilities',
        headers: headers(),
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().data).toEqual([expect.objectContaining({ provider: 'generic' })]);
    });

    it('answers 202 with the sent command, and the gateway got it', async () => {
      const res = await app.inject({
        method: 'POST',
        url: `/v1/vehicles/${vehicleId}/commands`,
        headers: headers('MANAGER'),
        payload: { type: 'REQUEST_POSITION' },
      });
      expect(res.statusCode).toBe(202);
      expect(res.json()).toMatchObject({
        type: 'REQUEST_POSITION',
        status: 'SENT',
        providerRef: 'gw-1',
      });
      expect(gateway.commands).toEqual([
        expect.objectContaining({ type: 'REQUEST_POSITION', ident: 'contract-ident-1' }),
      ]);
    });

    it('keeps the command in the vehicle history', async () => {
      const res = await app.inject({
        method: 'GET',
        url: `/v1/vehicles/${vehicleId}/commands`,
        headers: headers(),
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().data).toHaveLength(1);
    });
  });

  describe('POST /webhook/:provider', () => {
    // Distinct timestamps: two points at the same instant are one point.
    const message = (secondsAgo: number) => ({
      ident: 'contract-ident-1',
      timestamp: new Date(Date.now() - secondsAgo * 1000).toISOString(),
      latitude: 59.33,
      longitude: 18.06,
      speed: 42,
    });

    it('stores a batch and answers 200 with its counts', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/webhook/generic',
        headers: { 'x-webhook-secret': WEBHOOK_SECRET },
        payload: [message(20), message(10)],
      });
      expect(res.statusCode).toBe(200);
      expect(res.json()).toMatchObject({ success: true, processed: 2 });
    });

    it('refuses a wrong secret', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/webhook/generic',
        headers: { 'x-webhook-secret': 'wrong' },
        payload: [message(5)],
      });
      expect(res.statusCode).toBe(401);
    });
  });

  describe('events keyed the way ingest keys them', () => {
    it('lists an event with a generated UUID', async () => {
      const { id } = await prisma.event.create({
        data: {
          organizationId: headers()['x-test-org-id'],
          vehicleId,
          type: 'TRIP_END',
          timestamp: new Date(),
          data: { distance: 3 },
        },
      });
      const res = await app.inject({
        method: 'GET',
        url: `/v1/events?vehicleId=${vehicleId}`,
        headers: headers(),
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().data.map((event: { id: string }) => event.id)).toContain(id);
    });
  });

  describe('PATCH /v1/trips/:id', () => {
    it('sends mileageRate as a number, as the detail route does', async () => {
      const start = new Date(Date.now() - 3_600_000);
      const trip = await tripRows(prisma).create({
        data: {
          organizationId: headers()['x-test-org-id'],
          vehicleId,
          startTime: start,
          endTime: new Date(),
          distance: 12,
          duration: 1800,
          maxSpeed: 80,
          avgSpeed: 40,
        },
      });
      const res = await app.inject({
        method: 'PATCH',
        url: `/v1/trips/${trip.id}`,
        headers: headers(),
        payload: { mileageRate: 2.5 },
      });
      expect(res.statusCode).toBe(200);
      expect(res.json().mileageRate).toBe(2.5);
    });
  });
}
