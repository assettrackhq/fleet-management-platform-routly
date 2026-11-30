export const partnerSelect = {
  id: true,
  name: true,
  slug: true,
  parentId: true,
  contactEmail: true,
  notes: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export const deviceSelect = {
  id: true,
  providerDeviceId: true,
  ident: true,
  name: true,
  deviceTypeName: true,
  phone: true,
  syncedAt: true,
  allocatedAt: true,
  organizationId: true,
  channel: { select: { id: true, name: true, protocolName: true, isActive: true } },
  organization: { select: { id: true, name: true, slug: true } },
  assignments: {
    where: { endedAt: null },
    take: 1,
    select: { vehicle: { select: { id: true, name: true, plateNumber: true, archivedAt: true } } },
  },
} as const;

interface PoolVehicle {
  id: string;
  name: string;
  plateNumber: string;
  archivedAt: Date | null;
}

/** A pool row as the console has always had it: the vehicle it feeds, flattened from its open assignment. */
export function presentPoolDevice<T extends { assignments: Array<{ vehicle: PoolVehicle }> }>(
  row: T
) {
  const { assignments, ...rest } = row;
  const vehicle = assignments[0]?.vehicle ?? null;
  return {
    ...rest,
    vehicleId: vehicle?.id ?? null,
    vehicle: vehicle ? { ...vehicle, isActive: vehicle.archivedAt === null } : null,
  };
}
