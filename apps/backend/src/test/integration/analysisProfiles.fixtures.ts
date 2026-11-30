import type { PrismaClient } from '@prisma/client';
import type { LightMyRequestResponse } from 'fastify';
import { type AdminOrgCtx, useAdminOrg } from './support/adminOrgHarness.js';

export { describeIntegration } from './support/adminOrgHarness.js';

export interface ProfilesCtx extends AdminOrgCtx {
  vanId: string;
  reeferId: string;
  vansGroupId: string;
  reefersGroupId: string;
  put: (body: Record<string, unknown>) => Promise<LightMyRequestResponse>;
  resolved: (vehicleId: string, kind?: string) => ReturnType<typeof fetchResolved>;
}

const fetchResolved = async (ctx: AdminOrgCtx, vehicleId: string, kind: string) => {
  const res = await ctx.app.inject({
    method: 'GET' as const,
    url: `/v1/analysis-profiles/resolved/${vehicleId}?kind=${kind}`,
    headers: ctx.headers(),
  });
  return res.json();
};

const deleteProfiles = async (prisma: PrismaClient, orgId: string) => {
  await prisma.analysisProfile.deleteMany({
    where: {
      OR: [
        { organizationId: orgId },
        { group: { organizationId: orgId } },
        { vehicle: { organizationId: orgId } },
      ],
    },
  });
};

/** One org per part file (`test-profiles-<part>`), so parallel parts never share rows. */
export function useProfilesOrg(part: string): ProfilesCtx {
  const ctx = useAdminOrg({
    slug: `test-profiles-${part}`,
    orgName: `Test Profiles ${part} Org`,
    email: `test-profiles-${part}@integration.com`,
    userName: 'Test Profiles User',
    // A mixed operator: dry vans, and a refrigerated subtree beneath them.
    seed: async ({ prisma, orgId }) => {
      const vans = await prisma.group.create({ data: { name: 'Vans', organizationId: orgId } });
      ctx.vansGroupId = vans.id;
      const reefers = await prisma.group.create({
        data: { name: 'Reefers', organizationId: orgId, parentId: vans.id },
      });
      ctx.reefersGroupId = reefers.id;

      const van = await prisma.vehicle.create({
        data: { name: 'Dry van', plateNumber: 'VAN-001', organizationId: orgId, groupId: vans.id },
      });
      ctx.vanId = van.id;
      const reefer = await prisma.vehicle.create({
        data: {
          name: 'Reefer',
          plateNumber: 'REF-001',
          organizationId: orgId,
          groupId: reefers.id,
        },
      });
      ctx.reeferId = reefer.id;
    },
    cleanup: async (prisma, orgId) => {
      await deleteProfiles(prisma, orgId);
      await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
      await prisma.group.deleteMany({ where: { organizationId: orgId } });
    },
    resetEach: deleteProfiles,
  }) as ProfilesCtx; // vanId..resolved are assigned in seed and below

  ctx.put = async (body) =>
    await ctx.app.inject({
      method: 'PUT' as const,
      url: '/v1/analysis-profiles',
      headers: ctx.headers(),
      payload: body,
    });

  ctx.resolved = async (vehicleId, kind = 'trip') => await fetchResolved(ctx, vehicleId, kind);

  return ctx;
}
