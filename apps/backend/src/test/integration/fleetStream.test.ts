/**
 * The live socket's rows and audience, against a real database.
 *
 * The rows must be the snapshot's rows: the socket once built its own copy,
 * which fell behind when `/v1/fleet/live` grew `activeStates`/`primaryState`
 * and then failed its own schema check on every delivery. The audience must
 * follow the person's standing as it changes — role, membership, grants, the
 * key they connected with — not as it was at the upgrade. The socket end
 * to end — auth, two organisations, a webhook batch — is
 * `fleetStreamSocket.test.ts`.
 */

import { describe, expect, it } from 'vitest';
import { mintApiKey } from '../../services/apiKeys/index.js';
import { readStreamAccess } from '../../services/fleetStream/access.js';
import {
  type FleetUpdate,
  publishFleetUpdates,
  subscribeFleetUpdates,
} from '../../services/fleetStream/bus.js';
import { getLiveRowsByIds } from '../../services/fleetStream/liveRow.js';
import { fleetStreamFixture, stream } from './fleetStream.fixtures.js';

process.env.SKIP_AUTH = 'true';
process.env.NODE_ENV = 'test';

const describeIntegration = process.env.RUN_INTEGRATION_TESTS === 'true' ? describe : describe.skip;

describeIntegration('Fleet stream rows and audience', () => {
  fleetStreamFixture();

  it('builds exactly the row GET /v1/fleet/live answers, org-scoped', async () => {
    const { app, orgAId, vehicleAId, vehicleBId } = stream;
    const rows = await getLiveRowsByIds(app, orgAId, [vehicleAId, vehicleBId]);
    expect([...rows.keys()]).toEqual([vehicleAId]);

    const res = await app.inject({
      method: 'GET',
      url: `/v1/fleet/live?vehicleIds=${vehicleAId}`,
      headers: { 'x-test-org-id': orgAId, 'x-test-role': 'ADMIN' },
    });
    expect(res.statusCode).toBe(200);
    const snapshot = res.json().vehicles[0];

    expect(rows.get(vehicleAId)).toEqual(snapshot);
    expect(snapshot).toMatchObject({
      id: vehicleAId,
      status: 'offline',
      position: null,
      activeStates: expect.any(Array),
    });
    expect(snapshot).toHaveProperty('primaryState');
  });

  it('re-reads role, grants and membership instead of trusting the upgrade', async () => {
    const { app, orgAId, orgBId, vehicleAId, userId } = stream;
    // Connected as an ADMIN; everything after is read from the database.
    const principal = { actorType: 'USER' as const, userId, organizationId: orgAId, role: 'ADMIN' };
    const setUser = (data: {
      role?: 'USER' | 'ADMIN';
      organizationId?: string;
      isActive?: boolean;
    }) => {
      const { isActive, ...rest } = data;
      return app.prisma.user.update({
        where: { id: userId },
        data: {
          ...rest,
          ...(isActive === undefined ? {} : { archivedAt: isActive ? null : new Date() }),
        },
      });
    };

    await setUser({ role: 'ADMIN' });
    expect(await readStreamAccess(app, principal)).toEqual({
      ok: true,
      accessibleVehicleIds: null,
    });

    // Demoted: the socket stays, but hears only its grants — none yet.
    await setUser({ role: 'USER' });
    expect(await readStreamAccess(app, principal)).toEqual({ ok: true, accessibleVehicleIds: [] });

    const grant = await app.prisma.userVehicleGrant.create({
      data: { userId, vehicleId: vehicleAId, organizationId: orgAId },
    });
    expect(await readStreamAccess(app, principal)).toEqual({
      ok: true,
      accessibleVehicleIds: [vehicleAId],
    });
    await app.prisma.userVehicleGrant.delete({ where: { id: grant.id } });
    expect(await readStreamAccess(app, principal)).toEqual({ ok: true, accessibleVehicleIds: [] });

    await setUser({ organizationId: orgBId });
    expect(await readStreamAccess(app, principal)).toMatchObject({ ok: false, code: 4403 });

    await setUser({ organizationId: orgAId, isActive: false });
    expect(await readStreamAccess(app, principal)).toMatchObject({ ok: false, code: 4401 });
    await setUser({ isActive: true });
  });

  it('closes a key-authenticated socket once the key is revoked', async () => {
    const { app, orgAId, userId } = stream;
    await app.prisma.user.update({ where: { id: userId }, data: { role: 'ADMIN' } });
    const minted = mintApiKey();
    const key = await app.prisma.apiKey.create({
      data: {
        organizationId: orgAId,
        name: 'stream',
        hash: minted.hash,
        prefix: minted.prefix,
        role: 'ADMIN',
        scopes: ['read'],
        createdById: userId,
      },
    });
    const principal = {
      actorType: 'API_KEY' as const,
      apiKeyId: key.id,
      userId,
      organizationId: orgAId,
      role: 'ADMIN',
    };
    expect(await readStreamAccess(app, principal)).toEqual({
      ok: true,
      accessibleVehicleIds: null,
    });

    await app.prisma.apiKey.update({ where: { id: key.id }, data: { revokedAt: new Date() } });
    expect(await readStreamAccess(app, principal)).toMatchObject({ ok: false, code: 4401 });
  });

  it('never hands a socket of one organisation the other organisation’s batch', async () => {
    const { app, orgAId, orgBId, vehicleAId } = stream;
    const heardA: FleetUpdate[] = [];
    const heardB: FleetUpdate[] = [];
    const stopA = await subscribeFleetUpdates(app, orgAId, (update) => heardA.push(update));
    const stopB = await subscribeFleetUpdates(app, orgBId, (update) => heardB.push(update));

    await publishFleetUpdates(app, [{ organizationId: orgAId, vehicleIds: [vehicleAId] }]);

    expect(heardA).toEqual([{ organizationId: orgAId, vehicleIds: [vehicleAId] }]);
    expect(heardB).toEqual([]);

    await stopA();
    await stopB();
  });
});
