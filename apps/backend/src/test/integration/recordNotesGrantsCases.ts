import { beforeAll, describe, expect, it } from 'vitest';
import { dbTargetType, type RecordType } from '../../services/records/targets.js';
import {
  activityId,
  app,
  as,
  driverId,
  eventId,
  maintenanceId,
  orgId,
  prisma,
  tripId,
  vehicleId,
} from './recordNotesFixture.js';

async function member(suffix: string, role: 'USER' | 'ADMIN', grantedVehicleId?: string) {
  const user = await prisma.user.create({
    data: { email: `record-notes-${suffix}@test.com`, role, organizationId: orgId },
  });
  if (grantedVehicleId) {
    await prisma.userVehicleGrant.create({
      data: { userId: user.id, vehicleId: grantedVehicleId, organizationId: orgId },
    });
  }
  return user.id;
}

export function recordNotesGrantCases() {
  describe('record vehicle grants', () => {
    let decoyId: string;

    beforeAll(async () => {
      const decoy = await prisma.vehicle.create({
        data: { name: 'Other granted truck', plateNumber: 'NT-2', organizationId: orgId },
      });
      decoyId = decoy.id;
      // Driver visibility follows the currently assigned vehicle, like driver detail/list.
      await prisma.driverAssignment.create({
        data: { organizationId: orgId, vehicleId, driverId, beganAt: new Date(0) },
      });
    });

    const targets: Array<[RecordType, () => string]> = [
      ['trip', () => tripId],
      ['activity', () => activityId],
      ['event', () => eventId],
      ['fuel-event', () => eventId],
      ['maintenance-record', () => maintenanceId],
      ['vehicle', () => vehicleId],
      ['driver', () => driverId],
    ];

    it.each(targets)('hides %s notes and timeline without its vehicle grant', async (type, id) => {
      const targetId = id();
      const url = `/v1/records/${type}/${targetId}`;
      const restrictedId = await member(`${type}-restricted`, 'USER', decoyId);
      const ungrantedId = await member(`${type}-ungranted`, 'USER');
      for (const userId of [restrictedId, ungrantedId]) {
        // Own notes ensure author checks cannot explain a denied PATCH or DELETE.
        const note = await prisma.recordNote.create({
          data: {
            organizationId: orgId,
            targetType: dbTargetType(type),
            targetId,
            authorId: userId,
            authorName: 'Restricted',
            body: 'Private record note',
          },
        });
        for (const [method, path, payload] of [
          ['GET', '/notes', undefined],
          ['POST', '/notes', { body: 'Unauthorized addition' }],
          ['PATCH', `/notes/${note.id}`, { body: 'Unauthorized edit' }],
          ['DELETE', `/notes/${note.id}`, undefined],
          ['GET', '/timeline', undefined],
        ] as const) {
          const response = await app.inject({
            method,
            url: `${url}${path}`,
            headers: as(userId, 'USER'),
            payload,
          });
          expect(response.statusCode, `${method} ${type}${path}`).toBe(404);
        }
        const persisted = await prisma.recordNote.findUniqueOrThrow({ where: { id: note.id } });
        expect(persisted).toMatchObject({ body: 'Private record note', deletedAt: null });
      }
      expect(await prisma.recordNote.count({ where: { targetId } })).toBe(2);
    });

    it.each(targets)(
      'serves all five %s routes with a grant or an unrestricted role',
      async (type, id) => {
        const url = `/v1/records/${type}/${id()}`;
        // Fresh users isolate each case's write budget and simulated session credential.
        for (const role of ['USER', 'ADMIN'] as const) {
          const userId = await member(
            `${type}-${role}`,
            role,
            role === 'USER' ? vehicleId : undefined
          );
          const headers = as(userId, role);
          const created = await app.inject({
            method: 'POST',
            url: `${url}/notes`,
            headers,
            payload: { body: 'Visible note' },
          });
          expect(created.statusCode, `${role} POST ${type}`).toBe(201);
          const noteId = created.json<{ id: string }>().id;
          const listed = await app.inject({ method: 'GET', url: `${url}/notes`, headers });
          expect(listed.statusCode, `${role} GET ${type}`).toBe(200);
          expect(listed.json<{ data: Array<{ id: string }> }>().data).toContainEqual(
            expect.objectContaining({ id: noteId })
          );
          const timeline = await app.inject({ method: 'GET', url: `${url}/timeline`, headers });
          expect(timeline.statusCode, `${role} timeline ${type}`).toBe(200);
          const edited = await app.inject({
            method: 'PATCH',
            url: `${url}/notes/${noteId}`,
            headers,
            payload: { body: 'Edited note' },
          });
          expect(edited.statusCode, `${role} PATCH ${type}`).toBe(200);
          expect(edited.json<{ body: string }>().body).toBe('Edited note');
          const removed = await app.inject({
            method: 'DELETE',
            url: `${url}/notes/${noteId}`,
            headers,
          });
          expect(removed.statusCode, `${role} DELETE ${type}`).toBe(204);
        }
      }
    );
  });
}
