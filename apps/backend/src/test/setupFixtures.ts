/**
 * Seed data for tests: an organisation, a user, and a few vehicles, drivers and groups.
 */
import { getTestPrisma } from './testDb.js';

/**
 * Test fixtures - seed data for tests
 */
export interface TestFixtures {
  organizationId: string;
  userId: string;
  vehicles: Array<{ id: string; name: string; plateNumber: string }>;
  drivers: Array<{ id: string; name: string }>;
  groups: Array<{ id: string; name: string }>;
}

/**
 * Create test organization and user
 */
export async function createTestOrganization(): Promise<{
  organizationId: string;
  userId: string;
}> {
  const prisma = getTestPrisma();

  const org = await prisma.organization.create({
    data: {
      name: 'Test Organization',
      slug: `test-org-${Date.now()}`,
    },
  });

  const user = await prisma.user.create({
    data: {
      email: `test-${Date.now()}@example.com`,
      name: 'Test User',
      role: 'ADMIN',
      organizationId: org.id,
    },
  });

  return { organizationId: org.id, userId: user.id };
}

/**
 * Create test fixtures with sample data
 */
export async function createTestFixtures(): Promise<TestFixtures> {
  const prisma = getTestPrisma();
  const { organizationId, userId } = await createTestOrganization();

  // Create groups
  const groups = await Promise.all([
    prisma.group.create({
      data: { name: 'Group A', organizationId },
    }),
    prisma.group.create({
      data: { name: 'Group B', organizationId },
    }),
  ]);

  // Create drivers
  const drivers = await Promise.all([
    prisma.driver.create({
      data: {
        name: 'John Driver',
        phone: '+1234567890',
        email: 'john@test.com',
        organizationId,
      },
    }),
    prisma.driver.create({
      data: {
        name: 'Jane Driver',
        phone: '+0987654321',
        email: 'jane@test.com',
        organizationId,
      },
    }),
  ]);

  // Create vehicles
  const vehicles = await Promise.all([
    prisma.vehicle.create({
      data: {
        name: 'Test Vehicle 1',
        plateNumber: 'TEST001',
        brand: 'Toyota',
        model: 'Camry',
        year: 2022,
        organizationId,
        groupId: groups[0].id,
        driverId: drivers[0].id,
      },
    }),
    prisma.vehicle.create({
      data: {
        name: 'Test Vehicle 2',
        plateNumber: 'TEST002',
        brand: 'Honda',
        model: 'Accord',
        year: 2023,
        organizationId,
        groupId: groups[1].id,
      },
    }),
    prisma.vehicle.create({
      data: {
        name: 'Test Vehicle 3',
        plateNumber: 'TEST003',
        organizationId,
      },
    }),
  ]);

  return {
    organizationId,
    userId,
    vehicles: vehicles.map((v) => ({ id: v.id, name: v.name, plateNumber: v.plateNumber })),
    drivers: drivers.map((d) => ({ id: d.id, name: d.name })),
    groups: groups.map((g) => ({ id: g.id, name: g.name })),
  };
}

/**
 * Helper to make authenticated requests
 * Injects mock auth headers for testing
 */
export function mockAuthHeaders(userId: string, organizationId: string): Record<string, string> {
  return {
    'x-test-user-id': userId,
    'x-test-org-id': organizationId,
  };
}
