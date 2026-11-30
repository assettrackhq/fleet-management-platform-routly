/**
 * Maintenance reminders: the audit trail of the writes that move a plan.
 */

import { describe, expect, it } from 'vitest';
import {
  audited,
  createPlan,
  DAY_MS,
  headers,
  reminders,
  remindersFixture,
  vehicle,
} from './maintenanceReminders.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Maintenance reminders', () => {
  remindersFixture('test-maintenance-reminders-audit');

  it('a PATCH adding a calendar interval to an old plan starts it now', async () => {
    const { app, prisma } = reminders;
    const truck = await vehicle('patched', 10_000);
    const plan = await createPlan({ vehicleId: truck, name: 'Inspection', intervalKm: 50_000 });
    await prisma.maintenancePlan.update({
      where: { id: plan.id },
      data: { createdAt: new Date(Date.now() - 730 * DAY_MS), lastNotifiedStatus: 'DUE_SOON' },
    });

    const response = await app.inject({
      method: 'PATCH',
      url: `/v1/maintenance/plans/${plan.id}`,
      headers: headers(),
      payload: { intervalDays: 365 },
    });
    expect(response.statusCode).toBe(200);
    expect(JSON.parse(response.body).status).toBe('OK');
    const stored = await prisma.maintenancePlan.findUniqueOrThrow({ where: { id: plan.id } });
    expect(stored.lastNotifiedStatus).toBeNull();
    expect(stored.lastServiceAt).not.toBeNull();

    const row = await audited('maintenance.plan.updated', plan.id);
    const changes = row.changes as {
      before: Record<string, unknown>;
      after: Record<string, unknown>;
    };
    expect(changes.before.intervalDays).toBeNull();
    expect(changes.after.intervalDays).toBe(365);
    expect(changes.before.lastNotifiedStatus).toBe('DUE_SOON');
  });

  it('a calibration is audited with what it read before', async () => {
    const { app } = reminders;
    const truck = await vehicle('calibrated', 12_000);
    const response = await app.inject({
      method: 'PUT',
      url: `/v1/vehicles/${truck}/accumulators`,
      headers: headers(),
      payload: { odometerKm: 12_500 },
    });
    expect(response.statusCode).toBe(200);

    const row = await audited('vehicle.calibrated', truck);
    expect(row.changes).toEqual({ before: { odometerKm: 12_000 }, after: { odometerKm: 12_500 } });
  });
});
