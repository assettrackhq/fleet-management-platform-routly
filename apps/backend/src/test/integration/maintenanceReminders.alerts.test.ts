/**
 * Maintenance reminders: the reminder pass: origins, one alert per plan, a new interval alerting again.
 */

import { describe, expect, it } from 'vitest';
import { collectDueReminders } from '../../services/maintenance/reminders.js';
import { systemEventTypeId } from './eventTypeFixture.js';
import {
  createPlan,
  headers,
  KM,
  reminders,
  remindersFixture,
  setOdometer,
  vehicle,
} from './maintenanceReminders.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Maintenance reminders', () => {
  remindersFixture('test-maintenance-reminders-alerts');

  it('a plan made before the first odometer reading starts from that reading', async () => {
    const { app, prisma } = reminders;
    const truck = await vehicle('late', null);
    const plan = await createPlan({ vehicleId: truck, name: 'Oil change', intervalKm: 10_000 });
    expect(plan.lastServiceKm).toBeNull();

    await setOdometer(truck, 90_000);
    await collectDueReminders(app);

    const told = await prisma.notification.count({ where: { eventId: { startsWith: plan.id } } });
    expect(told).toBe(0);
    const stored = await prisma.maintenancePlan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(stored.lastServiceMeters).toBe(90_000 * KM);

    const list = await app.inject({
      method: 'GET',
      url: `/v1/maintenance/plans?vehicleId=${truck}`,
      headers: headers(),
    });
    expect(JSON.parse(list.body).data[0].status).toBe('OK');
  });

  it('a completion with no reading keeps the origin it had', async () => {
    const { app, prisma } = reminders;
    const truck = await vehicle('silent', null);
    const plan = await createPlan({
      vehicleId: truck,
      name: 'Brakes',
      intervalKm: 20_000,
      lastServiceKm: 5_000,
    });
    const done = await app.inject({
      method: 'POST',
      url: `/v1/maintenance/plans/${plan.id}/complete`,
      headers: headers(),
      payload: {},
    });
    expect(done.statusCode).toBe(201);
    expect(JSON.parse(done.body).odometerKm).toBeNull();
    const stored = await prisma.maintenancePlan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(stored.lastServiceMeters).toBe(5_000 * KM);
  });

  it('two plans overdue on one vehicle raise two alerts, and a new interval alerts again', async () => {
    const { app, prisma, orgId } = reminders;
    const rule = await prisma.eventAction.create({
      data: {
        organizationId: orgId,
        name: 'Overdue service',
        eventTypeId: await systemEventTypeId(prisma, 'maintenance_overdue'),
        dedupeWindowSec: 300,
      },
    });
    const truck = await vehicle('busy', 50_000);
    const oil = await createPlan({ vehicleId: truck, name: 'Oil change', intervalKm: 10_000 });
    const tyres = await createPlan({ vehicleId: truck, name: 'Tyres', intervalKm: 5_000 });

    await setOdometer(truck, 61_000);
    await collectDueReminders(app);

    const alerts = await prisma.alert.findMany({ where: { vehicleId: truck } });
    expect(alerts).toHaveLength(2);
    const oilAlert = alerts.find((alert) => (alert.data as { planId?: string }).planId === oil.id);
    expect(oilAlert?.message).toBe('Oil change overdue by 1,000 km');
    expect(oilAlert?.data).toMatchObject({ planName: 'Oil change', leg: 'DISTANCE', unit: 'km' });
    expect(alerts.some((alert) => (alert.data as { planId?: string }).planId === tyres.id)).toBe(
      true
    );

    // Serviced, then driven past due again: the next interval's OVERDUE is a
    // new incident, not a repeat the unique key swallows for ever.
    await prisma.eventAction.update({ where: { id: rule.id }, data: { dedupeWindowSec: 0 } });
    await app.cache.invalidatePattern('ingest:*');
    await app.inject({
      method: 'POST',
      url: `/v1/maintenance/plans/${oil.id}/complete`,
      headers: headers(),
      payload: { performedAt: new Date(Date.now() - 1000).toISOString() },
    });
    await setOdometer(truck, 72_000);
    await collectDueReminders(app);

    const forOil = await prisma.alert.findMany({ where: { vehicleId: truck, actionId: rule.id } });
    expect(
      forOil.filter((alert) => (alert.data as { planId?: string }).planId === oil.id)
    ).toHaveLength(2);
  });
});
