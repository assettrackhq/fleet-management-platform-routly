import type { Driver } from '@prisma/client';
import { Prisma } from '@prisma/client';

/** Shape returned by the driver API endpoints. */
export function serializeDriver(driver: Driver) {
  return {
    id: driver.id,
    name: driver.name,
    phone: driver.phone,
    email: driver.email,
    licenseNumber: driver.licenseNumber,
    licenseExpiry: driver.licenseExpiry?.toISOString() ?? null,
    driverKey: driver.driverKey,
    iButtonId: driver.iButtonId,
    isActive: driver.archivedAt === null,
    createdAt: driver.createdAt.toISOString(),
    updatedAt: driver.updatedAt.toISOString(),
  };
}

/**
 * Detect the Prisma P2002 unique-constraint violation for the
 * (organizationId, driverKey) composite key so routes can surface a clean 409
 * instead of a 500.
 */
export function isUniqueDriverKeyViolation(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return false;
  if (error.code !== 'P2002') return false;

  const target = error.meta?.target;
  if (Array.isArray(target)) {
    return target.includes('driverKey') || target.includes('driver_key');
  }
  if (typeof target === 'string') {
    return target.includes('driverKey') || target.includes('driver_key');
  }
  // Composite unique without explicit target metadata — assume it is the only
  // unique key on Driver (organizationId, driverKey).
  return true;
}
