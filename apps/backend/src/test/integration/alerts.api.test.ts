/**
 * Alerts API integration tests: the rules endpoints and the alert panel.
 * The pipeline half lives in alerts.pipeline.test.ts.
 */

import { describe, expect, it } from 'vitest';
import { describeIntegration, useAlertsFixture } from './alerts.fixtures.js';

describeIntegration('Alerts integration', () => {
  const ctx = useAlertsFixture('api');
  const { authHeaders, raise, createRule } = ctx;

  describe('rules', () => {
    it('rejects a scope naming something from another organisation', async () => {
      const { app, prisma } = ctx;
      const other = await prisma.organization.upsert({
        where: { slug: 'test-alerts-api-other' },
        update: {},
        create: { name: 'Other', slug: 'test-alerts-api-other' },
      });
      const foreign = await prisma.vehicle.create({
        data: { name: 'Foreign', plateNumber: 'FGN-1', organizationId: other.id },
      });

      const response = await app.inject({
        method: 'POST',
        url: '/v1/event-actions',
        headers: authHeaders(),
        payload: { name: 'Bad', eventTypeId: ctx.speedingId, vehicleIds: [foreign.id] },
      });

      expect(response.statusCode).toBe(400);

      await prisma.vehicle.delete({ where: { id: foreign.id } });
      await prisma.organization.delete({ where: { id: other.id } });
    });

    it('keeps the alerts a deleted rule raised', async () => {
      const { app, prisma, orgId } = ctx;
      const rule = await createRule();
      await raise();

      const deleted = await app.inject({
        method: 'DELETE',
        url: `/v1/event-actions/${rule.id}`,
        headers: authHeaders(),
      });
      expect(deleted.statusCode).toBe(204);

      const alerts = await prisma.alert.findMany({ where: { organizationId: orgId } });
      expect(alerts).toHaveLength(1);
      expect(alerts[0].actionId).toBeNull();
    });
  });

  describe('panel', () => {
    it('lists alerts with per-status counts', async () => {
      await createRule();
      await raise();

      const response = await ctx.app.inject({
        method: 'GET',
        url: '/v1/alerts?status=NEW',
        headers: authHeaders(),
      });

      expect(response.statusCode).toBe(200);
      const body = response.json();
      expect(body.data).toHaveLength(1);
      expect(body.counts.NEW).toBe(1);
    });

    it('acknowledges an alert for the whole fleet, and records who', async () => {
      const { app, prisma, orgId, userId } = ctx;
      await createRule();
      await raise();
      const alert = await prisma.alert.findFirstOrThrow({ where: { organizationId: orgId } });

      const response = await app.inject({
        method: 'PATCH',
        url: `/v1/alerts/${alert.id}`,
        headers: authHeaders(),
        payload: { status: 'ACKNOWLEDGED' },
      });

      expect(response.statusCode).toBe(200);
      expect(response.json().status).toBe('ACKNOWLEDGED');
      expect(response.json().acknowledgedBy).toBe(userId);
    });

    it('records an acknowledgement when an alert is resolved outright', async () => {
      const { app, prisma, orgId, userId } = ctx;
      await createRule();
      await raise();
      const alert = await prisma.alert.findFirstOrThrow({ where: { organizationId: orgId } });

      await app.inject({
        method: 'PATCH',
        url: `/v1/alerts/${alert.id}`,
        headers: authHeaders(),
        payload: { status: 'RESOLVED' },
      });

      const resolved = await prisma.alert.findUniqueOrThrow({ where: { id: alert.id } });
      expect(resolved.status).toBe('RESOLVED');
      // "Resolved by nobody" is not a useful audit line.
      expect(resolved.acknowledgedBy).toBe(userId);
    });

    it('refuses to move an alert back to new', async () => {
      const { app, prisma, orgId } = ctx;
      await createRule();
      await raise();
      const alert = await prisma.alert.findFirstOrThrow({ where: { organizationId: orgId } });

      const response = await app.inject({
        method: 'PATCH',
        url: `/v1/alerts/${alert.id}`,
        headers: authHeaders(),
        payload: { status: 'NEW' },
      });

      expect(response.statusCode).toBeGreaterThanOrEqual(400);
    });
  });
});
