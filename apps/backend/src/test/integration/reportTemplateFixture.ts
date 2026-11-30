import type { PrismaClient } from '@prisma/client';
import type { FastifyInstance } from 'fastify';

export let app: FastifyInstance;
export let prisma: PrismaClient;
export let org: string;
let other: string;
export let user: string;
export let system: string;
export let foreign: string;
export const config = {
  reportType: 'OBJECTS',
  rowGroupBy: 'VEHICLE',
  columns: ['tripCount'],
  vehicleIds: [],
  metrics: ['tripCount'],
};
export const headers = () => ({
  'x-test-org-id': org,
  'x-test-user-id': user,
  'x-test-role': 'ADMIN',
});

export async function setupTemplates() {
  const { buildApp } = await import('../../app.js');
  app = await buildApp({ logger: false });
  await app.ready();
  prisma = app.prisma;
  org = (
    await prisma.organization.create({
      data: { name: 'Templates', slug: 'test-templates', timezone: 'Europe/Stockholm' },
    })
  ).id;
  other = (
    await prisma.organization.create({ data: { name: 'Other', slug: 'test-templates-other' } })
  ).id;
  user = (
    await prisma.user.create({
      data: {
        email: 'template@test.com',
        name: 'Template owner',
        role: 'ADMIN',
        organizationId: org,
      },
    })
  ).id;
  system = (
    await prisma.reportTemplate.create({
      data: {
        name: 'Built in',
        reportType: 'OBJECTS',
        rowGroupBy: 'VEHICLE',
        config,
        isDefault: true,
      },
    })
  ).id;
  foreign = (
    await prisma.reportTemplate.create({
      data: {
        name: 'Foreign',
        reportType: 'OBJECTS',
        rowGroupBy: 'VEHICLE',
        config,
        organizationId: other,
      },
    })
  ).id;
}

export async function cleanupTemplates() {
  if (!prisma) return;
  await prisma.reportTemplate.deleteMany({
    where: { OR: [{ organizationId: { in: [org, other] } }, { id: system }] },
  });
  await prisma.organization.deleteMany({ where: { id: { in: [org, other] } } });
  await app.close();
}

/** Explicit grants keep fixture members restricted under the migration setting too. */
export async function templateMember(role: 'USER' | 'MANAGER', suffix: string) {
  const member = await prisma.user.create({
    data: { email: `template-${suffix}@test.com`, role, organizationId: org },
  });
  const vehicle = await prisma.vehicle.create({
    data: { name: suffix, plateNumber: `TPL-${suffix}`, organizationId: org },
  });
  await prisma.userVehicleGrant.create({
    data: { userId: member.id, vehicleId: vehicle.id, organizationId: org },
  });
  return { ...headers(), 'x-test-user-id': member.id, 'x-test-role': role };
}
