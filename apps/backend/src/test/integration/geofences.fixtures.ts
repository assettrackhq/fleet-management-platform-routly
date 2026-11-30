import { type AdminOrgCtx, useAdminOrg } from './support/adminOrgHarness.js';

export { describeIntegration } from './support/adminOrgHarness.js';

export const samplePolygonGeoJSON = {
  type: 'Polygon' as const,
  coordinates: [
    [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [0, 0],
    ],
  ],
};

/** One org per part file (`test-geofences-<part>`), so parallel parts never share rows. */
export function useGeofencesOrg(part: string): AdminOrgCtx {
  return useAdminOrg({
    slug: `test-geofences-${part}`,
    orgName: `Test Geofences ${part} Org`,
    email: `test-geofences-${part}@integration.com`,
    userName: 'Test Geofences User',
    cleanup: async (prisma, orgId) => {
      await prisma.geofence.deleteMany({ where: { organizationId: orgId } });
    },
    resetEach: async (prisma, orgId) => {
      await prisma.geofence.deleteMany({ where: { organizationId: orgId } });
    },
  });
}
