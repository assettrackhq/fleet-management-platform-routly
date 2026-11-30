import { describe, expect, it } from 'vitest';
import { tripRows } from '../tripRows.js';
import {
  driverOverrideFixture,
  headers,
  ov,
  readDriver,
  url,
} from './driverOverrideAuthorization.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.SKIP_ADMIN_CHECK = 'false';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Driver overrides require a manager and an organisation driver', () => {
  driverOverrideFixture();

  it.each(['activity'])('rejects foreign and unknown drivers on %s metadata', async (route) => {
    const { app, foreignDriverId } = ov;
    for (const id of [foreignDriverId, 'f3c109c0-55f1-58ed-9b37-b65f0e121081']) {
      const response = await app.inject({
        method: 'PATCH',
        url: url(route),
        headers: headers('MANAGER'),
        payload: { driverId: id },
      });
      expect(response.statusCode).toBe(404);
      expect(response.json().detail).toBe('Driver not found');
      expect(await readDriver(route)).toBeNull();
    }
  });

  it.each(['activity', '/driver'])('forbids USER assigning or clearing on %s', async (route) => {
    const { app, organizationId, driverId, tripId, activityId } = ov;
    for (const id of [driverId, null]) {
      await tripRows(app.prisma).update({
        where: { id: tripId },
        data: { organizationId: organizationId, driverId: id ? null : driverId },
      });
      await app.prisma.activity.update({
        where: { id: activityId },
        data: { organizationId: organizationId, driverId: id ? null : driverId },
      });
      const response = await app.inject({
        method: 'PATCH',
        url: url(route),
        headers: headers('USER'),
        payload: { driverId: id },
      });
      expect(response.statusCode).toBe(403);
      expect(await readDriver(route)).toBe(id ? null : driverId);
    }
  });

  it.each(['activity', ''])(
    'allows USER logbook edits and unchanged driver on %s',
    async (route) => {
      const { app, organizationId, driverId, tripId, activityId } = ov;
      await tripRows(app.prisma).update({
        where: { id: tripId },
        data: { organizationId: organizationId, driverId },
      });
      await app.prisma.activity.update({
        where: { id: activityId },
        data: { organizationId: organizationId, driverId },
      });
      for (const includeDriver of [false, true]) {
        const tags = [includeDriver ? 'same-driver' : 'annotation'];
        const response = await app.inject({
          method: 'PATCH',
          url: url(route),
          headers: headers('USER'),
          payload: { tags, ...(includeDriver ? { driverId } : {}) },
        });
        expect(response.statusCode).toBe(200);
        expect(response.json().tags).toEqual(tags);
        expect(await readDriver(route)).toBe(driverId);
      }
    }
  );

  it.each(['activity', '/driver'])('allows MANAGER assigning and clearing on %s', async (route) => {
    const { app, driverId } = ov;
    for (const id of [driverId, null]) {
      const response = await app.inject({
        method: 'PATCH',
        url: url(route),
        headers: headers('MANAGER'),
        payload: { driverId: id },
      });
      expect(response.statusCode).toBe(200);
      expect(await readDriver(route)).toBe(id);
    }
  });
  it.each(['USER', 'MANAGER'] as const)(
    'ignores driverId on trip metadata PATCH for %s',
    async (role) => {
      const { app, organizationId, driverId, tripId } = ov;
      for (const supplied of [driverId, null]) {
        const original = supplied === null ? driverId : null;
        await tripRows(app.prisma).update({
          where: { id: tripId },
          data: { organizationId: organizationId, driverId: original, driverOverridden: false },
        });
        const response = await app.inject({
          method: 'PATCH',
          url: url(''),
          headers: headers(role),
          payload: { driverId: supplied },
        });
        expect(response.statusCode).toBe(200);
        const trip = await tripRows(app.prisma).findUniqueOrThrow({ where: { id: tripId } });
        expect(trip.driverId).toBe(original);
        expect(trip.driverOverridden).toBe(false);
      }
    }
  );
});
