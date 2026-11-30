import type { PrismaClient } from '@prisma/client';

// Organization definitions with user roles
const ORGANIZATIONS = [
  {
    name: 'Demo Fleet',
    slug: 'demo-fleet',
    userEmail: 'owner@demo-fleet.local',
    userRole: 'ADMIN' as const,
  },
  {
    name: 'Acme Logistics',
    slug: 'acme-logistics',
    userEmail: 'owner@acme-logistics.local',
    userRole: 'USER' as const,
  },
] as const;

export { DEMO_FLEET_VEHICLES } from './demoVehicles.js';
export { ACME_DRIVERS, ACME_VEHICLES, DEMO_FLEET_DRIVERS, DEMO_FLEET_GROUPS } from './fleetData.js';

export interface OrganizationWithUser {
  id: string;
  name: string;
  slug: string;
}

export async function seedOrganizations(prisma: PrismaClient): Promise<OrganizationWithUser[]> {
  const orgs: OrganizationWithUser[] = [];

  for (const org of ORGANIZATIONS) {
    const organization = await prisma.organization.upsert({
      where: { slug: org.slug },
      update: { name: org.name, isActive: true },
      create: { name: org.name, slug: org.slug, isActive: true },
    });

    // Create a demo user record for the organization. NOTE: this seeds data
    // only — it does NOT create Better Auth credentials, so this user cannot
    // sign in. Use `pnpm ops:create-admin` to create a login-capable admin.
    await prisma.user.upsert({
      where: { email: org.userEmail },
      update: { organizationId: organization.id, role: org.userRole },
      create: {
        email: org.userEmail,
        name: org.name,
        organizationId: organization.id,
        role: org.userRole,
      },
    });

    orgs.push(organization);
    console.log(`Created org: ${org.name} with user ${org.userEmail} (role: ${org.userRole})`);
  }

  return orgs;
}
