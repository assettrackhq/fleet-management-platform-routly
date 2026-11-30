import { runDueReports } from '../../services/reports/runner.js';
import { localAttachmentStorage, putJsonGz, readJsonGz } from '../../services/storage/index.js';
import { app, config, headers, org, prisma, system, user } from './reportTemplateFixture.js';

export const period = { from: '2026-03-01T00:00:00.000Z', to: '2026-03-02T00:00:00.000Z' };
export const readRun = (id: string, suffix = '', as = headers()) =>
  app.inject({ method: 'GET', url: `/v1/reports/runs/${id}${suffix}`, headers: as });
export const createRun = (as = headers()) =>
  app.inject({
    method: 'POST',
    url: `/v1/reports/templates/${system}/runs`,
    headers: as,
    payload: period,
  });

export async function scheduledRun() {
  const template = await prisma.reportTemplate.create({
    data: {
      name: 'Scheduled',
      reportType: 'OBJECTS',
      rowGroupBy: 'VEHICLE',
      organizationId: org,
      createdById: user,
      config,
      schedule: 'daily:06:00',
      recipients: ['ok@example.com', 'bad@example.com'],
      createdAt: new Date('2026-03-01T00:00:00Z'),
    },
  });
  await runDueReports({
    prisma,
    lock: { claim: async () => true },
    now: () => new Date('2026-03-03T07:00:00Z'),
    transport: {
      send: async (mail) => {
        if (mail.to === 'bad@example.com') throw new Error('Mailbox full');
      },
    },
  });
  return prisma.reportRun.findFirstOrThrow({
    where: { templateId: template.id },
    include: { deliveries: true },
  });
}

export async function storeSnapshot(id: string) {
  const stored = await prisma.reportRun.findUniqueOrThrow({ where: { id } });
  const storage = localAttachmentStorage();
  const key = stored.resultStorageKey as string;
  const result = (await readJsonGz(storage, key)) as Record<string, unknown>;
  await putJsonGz(storage, key, {
    ...result,
    rows: [
      {
        groupKey: 'stored',
        groupLabel: 'Stored only',
        vehicleName: 'Snapshot van',
        tripCount: 73,
      },
    ],
  });
}

/** Actual grants keep these users restricted even with the ungranted-user migration setting on. */
export async function restrictedRunMembers() {
  const members = [];
  for (const name of ['Requester', 'Viewer', 'Owner']) {
    const member = await prisma.user.create({
      data: {
        name,
        email: `run-${name.toLowerCase()}@test.com`,
        role: 'USER',
        organizationId: org,
      },
    });
    const vehicle = await prisma.vehicle.create({
      data: {
        name,
        plateNumber: `RUN-${name}`,
        organizationId: org,
      },
    });
    await prisma.userVehicleGrant.create({
      data: { userId: member.id, vehicleId: vehicle.id, organizationId: org },
    });
    members.push({ ...headers(), 'x-test-user-id': member.id, 'x-test-role': 'USER' });
  }
  return members;
}
