/**
 * Configuration tables: notification preference rows and per-organisation settings.
 */

import { describe, expect, it } from 'vitest';
import { getFuelPricingSettings, setFuelPricingSettings } from '../../services/settings.js';
import { config, configTablesFixture, headers } from './configTables.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Configuration tables', () => {
  configTablesFixture('test-config-tables-settings');

  it('keeps notification choices as rows: a missing row is the default, a patch writes one', async () => {
    const { app, prisma, userId } = config;
    const before = await app.inject({
      method: 'GET',
      url: '/v1/users/me/preferences',
      headers: headers(),
    });
    expect(before.statusCode).toBe(200);
    expect(
      (before.json() as { notifications: { inApp: { trip: boolean } } }).notifications.inApp.trip
    ).toBe(false);
    expect(await prisma.notificationPreference.count({ where: { userId } })).toBe(0);

    const patched = await app.inject({
      method: 'PATCH',
      url: '/v1/users/me/preferences',
      headers: headers(),
      payload: { notifyInAppTrip: true },
    });
    expect(patched.statusCode).toBe(200);
    const shown = (
      patched.json() as {
        notifications: { inApp: Record<string, boolean>; email: Record<string, boolean> };
      }
    ).notifications;
    expect(shown.inApp.trip).toBe(true);
    expect(shown.email.trip).toBe(false);
    expect(await prisma.notificationPreference.findMany({ where: { userId } })).toEqual([
      expect.objectContaining({ category: 'trip', inApp: true, email: false }),
    ]);
  });

  it('keeps one organisation’s settings apart from another’s, and from the deployment’s', async () => {
    const { app, prisma, orgId, otherOrgId } = config;
    await setFuelPricingSettings(app, { pricePerLiter: 2, currency: 'SEK' }, orgId);
    expect(await getFuelPricingSettings(app, orgId)).toEqual({ pricePerLiter: 2, currency: 'SEK' });
    expect((await getFuelPricingSettings(app, otherOrgId)).currency).not.toBe('SEK');
    expect(
      await prisma.orgSetting.findUnique({
        where: { organizationId_key: { organizationId: orgId, key: 'fuel:pricing' } },
      })
    ).toMatchObject({ value: { pricePerLiter: 2, currency: 'SEK' } });
  });
});
