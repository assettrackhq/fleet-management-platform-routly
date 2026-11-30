import { type AdminOrgCtx, useAdminOrg } from './support/adminOrgHarness.js';

export { describeIntegration } from './support/adminOrgHarness.js';

/** One org per part file (`test-vehicles-<part>`), so parallel parts never share rows. */
export function useVehiclesOrg(part: string): AdminOrgCtx {
  return useAdminOrg({
    slug: `test-vehicles-${part}`,
    orgName: `Test Vehicles ${part} Org`,
    email: `test-vehicles-${part}@integration.com`,
    userName: 'Test User',
    cleanup: async (prisma, orgId) => {
      await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
      await prisma.driver.deleteMany({ where: { organizationId: orgId } });
      await prisma.group.deleteMany({ where: { organizationId: orgId } });
    },
    resetEach: async (prisma, orgId) => {
      await prisma.vehicle.deleteMany({ where: { organizationId: orgId } });
    },
  });
}
